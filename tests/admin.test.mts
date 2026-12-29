import { test } from "node:test";
import assert from "node:assert/strict";
import {
  adminInput,
  allowed,
  readQuery,
  url,
} from "../src/features/admin/model.ts";

const decision = {
  id: "ae110000-0000-4000-8000-000000000002",
  kind: "profiles",
  action: "suspend",
  expected: "active",
  reason: "  Kurallara aykırı işlem  ",
  confirmed: "yes",
};

test("Karar için geçerli kayıt, onay ve gerekçe gerekir", () => {
  assert.equal(adminInput.parse(decision).reason, "Kurallara aykırı işlem");
  for (const change of [
    { id: "" },
    { confirmed: undefined },
    { confirmed: "no" },
    { reason: "    kısa " },
    { reason: "a".repeat(401) },
  ]) {
    assert.equal(
      adminInput.safeParse({ ...decision, ...change }).success,
      false,
    );
  }
});

test("Hedef türü, işlem ve önceki durum birlikte doğrulanır", () => {
  for (const change of [
    { kind: "messages" },
    { kind: "admin_events" },
    { kind: "__proto__" },
    { action: "approved" },
    { expected: "suspended" },
    { action: "admin" },
  ]) {
    assert.equal(
      adminInput.safeParse({ ...decision, ...change }).success,
      false,
    );
  }
  assert.deepEqual(allowed("role_requests", "pending"), [
    "approved",
    "rejected",
  ]);
  assert.deepEqual(allowed("role_requests", "approved"), []);
});

test("Şikâyet kararı içerik denetimi ekranından kaldırılamaz", () => {
  assert.deepEqual(allowed("reports", "resolved"), ["dismissed"]);
  assert.deepEqual(allowed("posts", "reported"), []);
  assert.deepEqual(allowed("comments", "held"), ["restore"]);
  assert.deepEqual(allowed("lost_found_listings", "reunited"), ["hide"]);
  assert.deepEqual(allowed("adoption_listings", "closed"), []);
});

test("Yönetim filtreleri ekrana özeldir ve geçersiz sayfa ilk sayfaya döner", () => {
  assert.deepEqual(
    readQuery({
      bolum: "kullanicilar",
      tur: "posts",
      durum: "approved",
      sira: "date",
      ara: ["a", "b"],
      sayfa: "1.5",
    }),
    {
      section: "kullanicilar",
      term: "",
      category: "",
      state: "",
      sort: "new",
      page: 1,
    },
  );
  assert.equal(readQuery({ bolum: "__proto__" }).section, "genel");
  assert.equal(readQuery({ durum: "pending" }).section, "dogrulama");
  assert.equal(readQuery({ sayfa: 10001 }).page, 1);
});

test("Sonraki sayfada Türkçe arama ve sıralama parametreleri korunur", () => {
  const path = url("ilanlar", {
    ara: "Çınar & Şans + İpek",
    durum: "visible",
    tur: "lost",
    sira: "az",
    sayfa: "2",
  });
  const params = Object.fromEntries(
    new URL(path, "http://localhost").searchParams,
  );
  assert.deepEqual(readQuery(params), {
    section: "ilanlar",
    term: "Çınar & Şans + İpek",
    category: "lost",
    state: "visible",
    sort: "az",
    page: 2,
  });
});
