import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ageText,
  monthAge,
  listingSchema,
  filters,
  queryFor,
  editKey,
  message,
  motivation,
} from "../src/features/adoption/model.ts";
const sample = {
  title: "Pati",
  species: "Kedi",
  city: "İzmir",
  breed: "Tekir",
  sex: "female",
  vaccination: "full",
  neutered: "yes",
  birth_month: "2020-04",
  description: "Oyuncu bir kedi",
  energy: "low",
  home_need: "any",
  with_pets: "unknown",
  with_kids: "yes",
};
test("İlan formu sahip, durum ve fotoğraf yolunu kabul etmez", () => {
  const fields = listingSchema.parse({
    ...sample,
    owner_id: "başkası",
    status: "adopted",
    photo_path: "rastgele",
  });
  assert.deepEqual(fields, { ...sample, birth_month: "2020-04-01" });
  for (const change of [
    { birth_month: "2999-04" },
    { vaccination: "uydurma" },
    { description: " " },
    { home_need: "ev" },
    { sex: "" },
  ]) {
    assert.equal(
      listingSchema.safeParse({ ...sample, ...change }).success,
      false,
    );
  }
  assert.equal(editKey.safeParse({ id: "abc", revision: 0 }).success, false);
});
test("Yaş hesapları ay sınırlarını ve eksik kaydı ayırt eder", () => {
  assert.equal(monthAge("2025-12-01", new Date("2026-01-01T00:00:00Z")), 1);
  assert.equal(ageText(0), "1 aydan küçük");
  assert.equal(ageText(12), "1 yaş");
  assert.equal(ageText(17), "1 yaş 5 ay");
  assert.equal(ageText(null), "Yaşı bilinmiyor");
});
test("Sayfa ve eşleştirme tercihleri sunucuda doğrulanır", () => {
  assert.deepEqual(
    queryFor(
      filters.parse({
        species: "Kedi",
        sehir: " İzmir ",
        sayfa: -1,
        pace: "low",
        prefer: "Köpek",
        pets: "1",
      }),
    ),
    { species: "Kedi", sehir: "İzmir" },
  );
  const f = filters.parse({
    sayfa: "2",
    match: "1",
    pace: "low",
    home: "flat",
    prefer: "Kedi",
    kids: "1",
    sex: "geçersiz",
  });
  assert.deepEqual(queryFor(f), {
    match: "1",
    sayfa: "2",
    pace: "low",
    home: "flat",
    prefer: "Kedi",
    kids: "1",
  });
});
test("Boş mesajlar ve kısa başvurular kaydedilemez", () => {
  assert.equal(message.safeParse("   ").success, false);
  assert.equal(message.safeParse("x".repeat(4001)).success, false);
  assert.equal(motivation.safeParse(" :) ").success, false);
});
