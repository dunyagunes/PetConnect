import { test } from "node:test";
import assert from "node:assert/strict";
import {
  postSchema,
  reportSchema,
  parameters,
  searchSchema,
  localTime,
  stateOf,
} from "../src/features/lost/model.ts";
const sample = {
  kind: "lost",
  title: "Boncuk",
  description: "Mavi tasmalı tekir",
  city: "İzmir",
  district: "Bornova",
  species: "Kedi",
  published: "yes",
  latitude: "38.46531",
  longitude: "27.21687",
  observed_at: "2024-05-15T15:30",
};
test("Açık ilanda yalnızca yaklaşık konum ve TSİ tutulur", () => {
  const row = postSchema.parse(sample);
  assert.equal(row.latitude, 38.47);
  assert.equal(row.longitude, 27.22);
  assert.equal(localTime(new Date(row.observed_at)), sample.observed_at);
  assert.equal(stateOf({ kind: "found", status: "resolved" }), "resolved");
});
test("İlanlarda eksik onay, geçersiz tarih, konum ve iletişim verileri engellenir", () => {
  for (const patch of [
    { published: "" },
    { latitude: " " },
    { longitude: "181" },
    { observed_at: "2024-02-30T01:20" },
    { observed_at: "2999-03-14T10:10" },
    { district: "Atatürk Caddesi" },
    { title: "Pati 0532 123 45 67" },
    { description: "beni@ornek.org" },
    { title: "Barış Sk. No 2" },
    { city: "www.ornek.com" },
  ]) {
    assert.equal(
      postSchema.safeParse({ ...sample, ...patch }).success,
      false,
      JSON.stringify(patch),
    );
  }
});
test("Özel gözlem konumu için ayrı onay zorunludur", () => {
  const r = {
    ...sample,
    listing_id: crypto.randomUUID(),
    seen_at: sample.observed_at,
    note: "Bahçe kapısından çıktı.",
  };
  assert.equal(reportSchema.safeParse(r).success, false);
  assert.equal(
    reportSchema.parse({ ...r, consent: "yes" }).longitude,
    27.21687,
  );
});
test("Harita filtresi sayfalar arasında korunur, çözülen ilanlar için kaldırılır", () => {
  const f = searchSchema.parse({
    alan: "38,27,39,28",
    sayfa: "2",
    durum: "found",
    tur: "Kedi",
  });
  assert.deepEqual(parameters(f), {
    alan: "38,27,39,28",
    durum: "found",
    tur: "Kedi",
  });
  assert.equal(parameters({ ...f, durum: "resolved" }).alan, undefined);
  assert.equal(searchSchema.parse({ alan: "38,27,36,28" }).alan, undefined);
});
