import test from "node:test";
import assert from "node:assert/strict";
import {
  validBody,
  draft,
  decision,
  report,
  filters,
  reaction,
  videoFormat,
} from "../src/features/community/model.ts";
test("Gönderide sahip ve moderasyon alanı kullanıcıdan alınmaz", () => {
  const form = { body: "  Deneme  ", topic: "Bakım", visibility: "members" };
  assert.deepEqual(
    draft.parse({ ...form, author_id: crypto.randomUUID(), hidden: true }),
    { ...form, body: "Deneme", question: false },
  );
  assert.equal(draft.parse({ ...form, question: "yes" }).question, true);
  assert.equal(validBody("  ", false, false), false);
  assert.equal(validBody("  ", true, true), false);
  assert.equal(validBody("", false, true), true);
  assert.equal(draft.safeParse({ ...form, visibility: "all" }).success, false);
});
test("Topluluk filtreleri sayfa numarası ve medya türünü sınırlar", () => {
  assert.equal(filters.parse({ sayfa: "-1" }).sayfa, 1);
  assert.equal(filters.parse({ sayfa: "10001" }).sayfa, 1);
  assert.equal(filters.parse({ tur: "pdf" }).tur, "");
  assert.equal(filters.parse({ konu: "Sağlık", sayfa: "3" }).sayfa, 3);
});
test("Video uzantısı için MP4 veya WebM imzası ve MIME türü uyuşur", () => {
  const mp4 = Buffer.from("    ftypisom".padEnd(40));
  const webm = Buffer.concat([
    Buffer.from([26, 69, 223, 163]),
    Buffer.from("   webm".padEnd(40)),
  ]);
  assert.equal(videoFormat(mp4, "video/webm"), null);
  assert.equal(videoFormat(mp4, "video/mp4"), "mp4");
  assert.equal(videoFormat(webm, "video/webm"), "webm");
  assert.equal(videoFormat(webm, "video/mp4"), null);
  assert.equal(
    videoFormat(Buffer.from("<html>".repeat(30)), "video/mp4"),
    null,
  );
});
test("Şikâyet ve karar alanları sınırlıdır", () => {
  const id = crypto.randomUUID();
  assert.equal(
    report.safeParse({ id, type: "comment", reason: "x" }).success,
    false,
  );
  assert.equal(
    report.safeParse({ id, type: "post", reason: "Spam içerik" }).success,
    true,
  );
  assert.equal(decision.safeParse({ id, status: "approved" }).success, false);
  assert.equal(
    reaction.safeParse({ id, type: "admin", enabled: true }).success,
    false,
  );
  assert.equal(
    reaction.safeParse({ id, type: "save", enabled: true }).success,
    true,
  );
});
