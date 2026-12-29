import "server-only";
import sharp from "sharp";
export async function preparePhoto(file: File, maxEdge = 1600) {
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type))
    return null;
  const image = sharp(await file.arrayBuffer(), {
    limitInputPixels: 32000000,
    failOn: "error",
  });
  const meta = await image.metadata();
  if (file.type !== "image/" + meta.format || (meta.pages ?? 1) > 1)
    return null;
  // Yeniden kodlama EXIF, GPS konumu ve diğer dosya üst verilerini kaldırır.
  return image
    .rotate()
    .resize({
      width: maxEdge,
      height: maxEdge,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 86 })
    .toBuffer();
}
