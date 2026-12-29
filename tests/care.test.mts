import { test } from "node:test";
import assert from "node:assert/strict";
import {
  grid,
  monthStart,
  amount,
  report,
  application,
  listing,
  spending,
} from "../src/features/care/model.ts";
import { recordSchema } from "../src/features/pets/model.ts";
test("Takvim pazartesiyle başlar, artık gün ve yıl geçişi korunur", () => {
  const days = grid("2024-02-15");
  assert.equal(days[3], "2024-02-01");
  assert.equal(days.at(-1), "2024-02-29");
  assert.equal(monthStart("2026-01-31", -1), "2025-12-01");
  assert.equal(monthStart("2026-12-31", 1), "2027-01-01");
});
test("Ondalık lira güvenle kuruşa dönüşür", () => {
  for (const [s, n] of [
    ["1", 100],
    ["0,01", 1],
    ["5.4", 540],
    ["19,99", 1999],
    ["9999999999,99", 999999999999],
  ] as const)
    assert.equal(amount.parse(s), n);
  for (const s of ["0", "1,333", "-5", "1e3", "10000000000", "2.500,00", "NaN"])
    assert.equal(amount.safeParse(s).success, false);
});
test("Altı aylık grafikte kayıtsız aylar sıfır, dağılım yalnız seçilen aydır", () => {
  const summary = report("2026-01-22", [
    { month: "2025-08-01", kurus: 100, category: "care" },
    { month: "2026-01-01", kurus: 329, category: "toy" },
    { month: "2026-01-01", kurus: 101, category: "food" },
  ]);
  assert.deepEqual(
    summary.trend.map((x) => x.kurus),
    [100, 0, 0, 0, 0, 430],
  );
  assert.equal(summary.total, 430);
  assert.deepEqual(
    summary.parts.map((x) => x.name),
    ["Oyuncak", "Mama"],
  );
});
test("Bakım türleri doğrulanır, eski görevler diğer kategorisinde kalır", () => {
  const row = {
    type: "care_tasks",
    title: "Akşam",
    due_at: "2027-01-01T00:30",
  };
  for (const category of [
    "food",
    "walk",
    "bath",
    "grooming",
    "medicine",
    "other",
  ])
    assert.ok(recordSchema.safeParse({ ...row, category }).success);
  assert.ok(!recordSchema.safeParse({ ...row, category: "payment" }).success);
  assert.ok(recordSchema.safeParse(row).success);
});
test("İstemci başvuru kararı, ilan sahibi veya gider sahibi belirleyemez", () => {
  const id = crypto.randomUUID();
  const result = application.parse({
    listing_id: id,
    message: "Mama getirebilirim",
    status: "accepted",
    applicant_id: id,
  });
  assert.equal("status" in result || "applicant_id" in result, false);
  const item = listing.parse({
    title: "Hafta sonu",
    city: "İzmir",
    description: "Kedilerin bakımı",
    kind: "care",
    ends_at: "2027-02-28",
    author_id: id,
  });
  assert.equal("author_id" in item, false);
  assert.equal(item.ends_at, "2027-02-28T23:59:59.999+03:00");
  assert.ok(!application.safeParse({ listing_id: id, message: "   " }).success);
  assert.ok(
    !spending.safeParse({
      pet: id,
      category: "food",
      amount_kurus: "1",
      spent_on: "2026-02-29",
      note: "",
    }).success,
  );
});
