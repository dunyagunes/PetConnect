import test from "node:test";
import assert from "node:assert/strict";
import {
  dateKey,
  mergeLines,
  sendSchema,
  requestSchema,
  roomTopic,
  type Line,
} from "../src/features/chat/model.ts";

const room = crypto.randomUUID();
const key = crypto.randomUUID();
test("Sohbet gönderiminde yalnız izin verilen alanlar ve doğrulanmış kimlikler alınır", () => {
  assert.deepEqual(
    sendSchema.parse({
      room,
      key,
      body: "  Selam ",
      sender_id: "başkası",
      position_no: 8,
    }),
    { room, key, body: "Selam" },
  );
  assert.equal(
    sendSchema.safeParse({ room, key, body: "a".repeat(4001) }).success,
    false,
  );
  assert.equal(
    sendSchema.safeParse({ room, key: "", body: "Selam" }).success,
    false,
  );
});
test("Sayfa, geçmiş imleci, arama ve oda kimliği doğrulanır", () => {
  assert.deepEqual(requestSchema.parse({ room, before: "42" }), {
    room,
    before: 42,
    page: 1,
    term: "",
  });
  for (const bad of [
    { room: "abc" },
    { page: "0" },
    { before: "-1" },
    { page: 1.2 },
    { term: "x".repeat(81) },
  ])
    assert.equal(requestSchema.safeParse(bad).success, false);
});
test("Yeniden teslim edilen mesajlar tek kopya halinde sıra numarasına göre birleşir", () => {
  const line = (n: number): Line => ({
    id: crypto.randomUUID(),
    body: String(n),
    conversation_id: room,
    sender_id: room,
    position_no: n,
    client_id: crypto.randomUUID(),
    photo_path: null,
    created_at: "2026-01-01T00:00:00Z",
  });
  const first = line(1),
    second = line(2),
    third = line(3);
  assert.deepEqual(mergeLines([second], [third, first, second, third]), [
    first,
    second,
    third,
  ]);
});
test("Kanal anahtarı döndüğünde konu değişir", () => {
  assert.equal(
    roomTopic({ id: room, channel_key: key }),
    "dm:" + room + ":" + key,
  );
  assert.notEqual(
    roomTopic({ id: room, channel_key: key }),
    roomTopic({ id: room, channel_key: crypto.randomUUID() }),
  );
});
test("Mesaj geçmişi İstanbul saatiyle gün değiştirir", () => {
  assert.equal(dateKey("2026-01-01T20:59:59Z"), "2026-01-01");
  assert.equal(dateKey("2026-01-01T21:00:00Z"), "2026-01-02");
});
