import { test } from "node:test";
import assert from "node:assert/strict";
import {
  petSchema,
  recordSchema,
  istanbul,
  tabQuery,
} from "../src/features/pets/model.ts";
const pet = {
  name: "Ponçik",
  species: "Kedi",
  breed: "Tekir",
  sex: "male",
  microchip: "000123456789012",
  kg: "3,725",
  birth_date: "2020-04-11",
};
test("Kimlik, mikroçip başındaki sıfırı korur ve kilo virgülünü dönüştürür", () => {
  const data = petSchema.parse(pet);
  assert.equal(data.microchip, pet.microchip);
  assert.equal(data.kg, 3.725);
  assert.equal(data.share, false);
  assert.equal(petSchema.parse({ ...pet, share: "yes" }).share, true);
});
test("Geçersiz tarih, mikroçip ve kilolar reddedilir", () => {
  for (const patch of [
    { kg: "0" },
    { kg: "-2" },
    { microchip: "1234" },
    { birth_date: "2030-02-30" },
    { birth_date: "2999-04-05" },
    { name: "   " },
  ]) {
    assert.equal(petSchema.safeParse({ ...pet, ...patch }).success, false);
  }
});
test("Aşı takvimi tarih üretmez, en az bir elle girilmiş tarih ister", () => {
  const vaccine = {
    type: "vaccinations",
    vaccine: "Karttaki aşı",
    administered_on: "",
    next_due_on: "",
  };
  assert.equal(recordSchema.safeParse(vaccine).success, false);
  const past = recordSchema.parse({
    ...vaccine,
    administered_on: "2020-03-04",
  });
  assert.deepEqual(past, {
    ...vaccine,
    administered_on: "2020-03-04",
    next_due_on: null,
  });
  assert.equal(
    recordSchema.safeParse({ ...vaccine, next_due_on: "2030-04-12" }).success,
    true,
  );
  assert.equal(
    recordSchema.safeParse({
      ...vaccine,
      administered_on: "2020-03-04",
      next_due_on: "2020-01-04",
    }).success,
    false,
  );
});
test("Bakım görevi İstanbul saatini korur, ilaç tarih sırası denetlenir", () => {
  const task = recordSchema.parse({
    type: "care_tasks",
    title: "Tara",
    due_at: "2027-01-01T00:30",
  });
  if (task.type !== "care_tasks") assert.fail();
  assert.equal(istanbul(new Date(task.due_at)), "2027-01-01T00:30");
  assert.equal(
    recordSchema.safeParse({
      type: "medications",
      name: "Test",
      instructions: "Not",
      starts_on: "2024-05-12",
      ends_on: "2024-05-11",
    }).success,
    false,
  );
});
test("Veteriner izni süre ve açık onay gerektirir", () => {
  const grant = {
    type: "pet_health_grants",
    vet_id: crypto.randomUUID(),
    days: "7",
  };
  assert.equal(recordSchema.safeParse(grant).success, false);
  assert.equal(
    recordSchema.safeParse({ ...grant, consent: "yes" }).success,
    true,
  );
  assert.equal(
    recordSchema.safeParse({ ...grant, consent: "yes", days: "999" }).success,
    false,
  );
  assert.equal(tabQuery.parse("unknown"), "ozet");
});
