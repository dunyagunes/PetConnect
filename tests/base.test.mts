import { test } from "node:test";
import assert from "node:assert/strict";
import { registration, displayName } from "../src/features/account/schema.ts";
import { articles, findArticles } from "../src/features/guides/articles.ts";
import { readFileSync } from "node:fs";
test("Kayıt verileri rol ataması içeremez", () => {
  const input = {
    email: "ada@example.org",
    display_name: " Ada ",
    password: "yeterince-uzun",
    role: "admin",
  };
  const saved = registration.parse(input);
  assert.equal(saved.display_name, "Ada");
  assert.equal("role" in saved, false);
  assert.equal(
    registration.safeParse({ ...input, password: "kısa" }).success,
    false,
  );
  assert.equal(displayName.safeParse("   ").success, false);
});
test("Türkçe arama, kategori ve sayfalar", () => {
  assert.equal(findArticles("TAVŞAN", "Bakım", 1).items.length, 1);
  assert.equal(findArticles("KEDİN", "", 1).items.length > 0, true);
  assert.equal(findArticles("TAVŞAN", "Sahiplenme", 1).items.length, 0);
  assert.deepEqual(
    [1, 2].flatMap((n) => findArticles("", "", n).items),
    articles,
  );
});
test("Kurulumla gelen yazılar ve görseller migration ile uyumlu", () => {
  const sql = readFileSync(
    "supabase/migrations/20260101000100_guides.sql",
    "utf8",
  );
  assert.deepEqual(JSON.parse(sql.split("$content$")[1]), articles);
  for (const a of articles)
    assert.ok(readFileSync("public/rehber/" + a.photo + ".jpg").length > 0);
});

import {
  credentials,
  professional,
  verification,
  resetForm,
  decision,
} from "../src/features/account/schema.ts";
import { roles } from "../src/features/account/roles.ts";

test("Üyelikte yönetici hesabı seçilemez ve mesleki kayıt numarası gerekir", () => {
  const member = {
    display_name: "Deniz",
    email: "deniz@example.test",
    password: "Deneme-123",
  };
  assert.equal(registration.parse(member).requested_role, "owner");
  assert.equal(
    registration.safeParse({ ...member, requested_role: "admin" }).success,
    false,
  );
  for (const requested_role of ["shelter", "veterinarian"]) {
    assert.equal(
      registration.safeParse({ ...member, requested_role }).success,
      false,
    );
    const details = {
      requested_role,
      institution: "Test kurum",
      reference_code: "TR-22",
    };
    assert.equal(
      registration.safeParse({ ...member, ...details }).success,
      true,
    );
    assert.equal(
      professional.safeParse({ ...details, reference_code: " " }).success,
      false,
    );
  }
});
test("Giriş, doğrulama ve şifre yenileme hatalı girdileri engeller", () => {
  const email = "deniz@example.test";
  assert.equal(
    credentials.safeParse({ email: "hatalı", password: "parola" }).success,
    false,
  );
  assert.equal(
    verification.safeParse({ email, token: "12345a" }).success,
    false,
  );
  const input = {
    email,
    token: "012345",
    password: "Deneme-123",
    confirm: "Deneme-123",
  };
  assert.equal(resetForm.safeParse(input).success, true);
  assert.equal(
    resetForm.safeParse({ ...input, confirm: "Deneme-456" }).success,
    false,
  );
  assert.equal(
    resetForm.safeParse({ ...input, password: "kısa", confirm: "kısa" })
      .success,
    false,
  );
});
test("Onay işlemi yalnız durum ve kimlik kabul eder, her rolün paneli farklıdır", () => {
  const id = "12345678-1111-4000-a000-000000000001";
  assert.equal(decision.safeParse({ id, status: "pending" }).success, false);
  assert.deepEqual(
    decision.parse({ id, status: "approved", requested_role: "admin" }),
    { id, status: "approved" },
  );
  assert.equal(new Set(Object.values(roles).map((role) => role.path)).size, 4);
});
