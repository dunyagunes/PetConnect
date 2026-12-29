import { test } from "node:test";
import assert from "node:assert/strict";
import {
  booking,
  dayOf,
  splitHours,
  weekday,
  plus,
  monday,
  slotPlan,
  review,
  profile,
  transition,
} from "../src/features/vets/model.ts";
test("Takvim Türkiye saatinde gece yarısını ve yıl sınırını korur", () => {
  assert.equal(dayOf("2026-12-31T21:00:00Z"), "2027-01-01");
  assert.equal(plus("2026-12-31", 1), "2027-01-01");
  assert.equal(monday("2027-01-03"), "2026-12-28");
  assert.equal(weekday("2027-01-03"), 7);
});
test("Seanslar çakışmaz ve çalışma aralığını aşmaz", () => {
  const list = splitHours("2027-01-10", "09:00", "10:40", 30);
  assert.equal(list.length, 3);
  assert.equal(list[0].starts_at, "2027-01-10T06:00:00.000Z");
  assert.equal(list[0].ends_at, list[1].starts_at);
  assert.equal(list[2].ends_at, "2027-01-10T07:30:00.000Z");
  assert.deepEqual(splitHours("2027-01-10", "09:00", "10:40", 0), []);
  assert.equal(
    slotPlan.safeParse({
      mode: "range",
      day: "2027-01-10",
      duration: "30",
      start: "10:00",
      end: "09:00",
    }).success,
    false,
  );
  assert.equal(
    profile.safeParse({
      name: "Test",
      specialty: "Dahiliye",
      bio: "",
      hours: [{ weekday: 1, opens: "10:00", closes: "10:00" }],
    }).success,
    false,
  );
});
test("Randevu formu kullanıcı ve durum alanı kabul etmez, paylaşım kapalı başlar", () => {
  const visit = {
    vet: crypto.randomUUID(),
    pet_id: crypto.randomUUID(),
    slot_id: crypto.randomUUID(),
    reason: "Kontrol",
  };
  assert.deepEqual(
    booking.parse({
      ...visit,
      owner_id: crypto.randomUUID(),
      status: "confirmed",
    }),
    { ...visit, share_health: false },
  );
  assert.equal(
    booking.parse({ ...visit, share_health: "yes" }).share_health,
    true,
  );
  assert.equal(
    transition.safeParse({ id: visit.vet, status: "requested" }).success,
    false,
  );
});
test("Yorum için puan, yayın onayı ve kişisel veri kontrolü gerekir", () => {
  const v = { id: crypto.randomUUID(), body: "İlgili bir hekim.", rating: "5" };
  assert.equal(review.safeParse(v).success, false);
  assert.equal(review.parse({ ...v, consent: "yes" }).rating, 5);
  assert.equal(
    review.safeParse({ ...v, consent: "yes", rating: "6" }).success,
    false,
  );
  assert.equal(
    review.safeParse({ ...v, consent: "yes", body: "0532 123 45 67" }).success,
    false,
  );
});
