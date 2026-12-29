import { test } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { imageFile } from "../src/features/account/schema.ts";
import { preparePhoto } from "../src/lib/pet-photo.ts";

test("Profil fotoğrafı boyutu ve izin verilen MIME türleri", () => {
  for (const [size, type] of [
    [0, "image/png"],
    [819201, "image/jpeg"],
    [20, "image/svg+xml"],
    [8, "text/plain"],
  ] as const) {
    const file = new File([new Uint8Array(size)], "foto.jpg", { type });
    assert.equal(imageFile.safeParse(file).success, false);
  }
});

test("Resim etiketi verilmiş düz metin ve uyuşmayan dosya biçimi reddedilir", async () => {
  const file = new File(["Sadece metin"], "foto.jpg", { type: "image/jpeg" });
  assert.equal(await preparePhoto(file, 640).catch(() => null), null);
  const png = await sharp({
    create: { width: 20, height: 10, channels: 3, background: "white" },
  })
    .png()
    .toBuffer();
  assert.equal(
    await preparePhoto(
      new File([new Uint8Array(png)], "foto.jpg", { type: "image/jpeg" }),
    ),
    null,
  );
});

test("Küçültülen profil fotoğrafı WebP olur ve EXIF bilgisi taşımaz", async () => {
  const raw = await sharp({
    create: { width: 1280, height: 640, channels: 3, background: "green" },
  })
    .withExif({ IFD0: { Artist: "Örnek" } })
    .jpeg()
    .toBuffer();
  assert.ok((await sharp(raw).metadata()).exif);
  const file = new File([new Uint8Array(raw)], "test.jpg", {
    type: "image/jpeg",
  });
  const output = await preparePhoto(imageFile.parse(file), 640);
  assert.ok(output);
  const meta = await sharp(output).metadata();
  assert.deepEqual(
    [meta.width, meta.height, meta.format, meta.exif],
    [640, 320, "webp", undefined],
  );
});
