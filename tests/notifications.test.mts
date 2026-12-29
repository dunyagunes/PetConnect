import { test } from "node:test";
import assert from "node:assert/strict";
import {
  destination,
  keys,
  groups,
  mutedSchema,
  type Topic,
} from "../src/features/notifications/model.ts";
const id = "bc120000-0000-4000-a000-000000000001";
const target = (topic: Topic) => ({
  topic,
  application_id: id,
  appointment_id: id,
  for_vet: false,
  chat_id: id,
  social_post_id: id,
  social_actor_id: id,
  lost_listing_id: id,
  volunteer_id: id,
  pet_id: id,
  vaccination_id: id,
  due_day: "2026-11-23",
});
test("Tüm konular tercih ekranında bir kez bulunur ve yerel bir hedefe açılır", () => {
  assert.deepEqual(groups.flatMap((g) => [...g[1]]).sort(), [...keys].sort());
  for (const topic of keys)
    assert.match(destination(target(topic)), /^\/[a-z]+/);
  assert.equal(mutedSchema.safeParse(keys).success, true);
  assert.equal(mutedSchema.safeParse(["comment", "comment"]).success, false);
  assert.equal(mutedSchema.safeParse(["admin"]).success, false);
});
test("Sahiplendirme kararları ve talepler doğru sekmede tek başvuruyu açar", () => {
  assert.equal(
    destination(target("application")),
    "/adoption/yonetim?sekme=gelen&basvuru=" + id,
  );
  assert.equal(
    destination(target("result")),
    "/adoption/yonetim?sekme=gonderilen&basvuru=" + id,
  );
  assert.equal(
    destination({ ...target("result"), application_id: null }),
    "/adoption/yonetim?sekme=gonderilen",
  );
});
test("Hekime ve sahibine aynı randevunun farklı görünümleri açılır", () => {
  const appointment = target("appointment");
  assert.equal(destination(appointment), "/randevular?randevu=" + id);
  assert.equal(
    destination({ ...appointment, for_vet: true }),
    "/randevular?randevu=" + id + "&hekim=1",
  );
});
test("Aşı ve görev için doğru hayvan, kayıt ve takvim günü kullanılır", () => {
  assert.equal(
    destination(target("vaccination")),
    "/pets/" + id + "?sekme=asilar&asi=" + id,
  );
  assert.equal(
    destination(target("task")),
    "/bakim?pet=" + id + "&gun=2026-11-23",
  );
  assert.equal(destination(target("family")), "/bakim?sekme=aile");
});
test("Sohbet, gözlem, yorum ve takip bağlantıları kimliklere göre belirlenir", () => {
  assert.equal(destination(target("message")), "/mesajlar/" + id);
  assert.equal(
    destination(target("sighting")),
    "/kayip/" + id + "#bildirimler",
  );
  assert.equal(
    destination(target("comment")),
    "/topluluk/gonderi/" + id + "#yorumlar",
  );
  assert.equal(destination(target("follow")), "/topluluk/uye/" + id);
});
