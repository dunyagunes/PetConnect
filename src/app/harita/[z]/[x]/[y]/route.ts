// Yalnızca tarayıcının çıkış proxy'sine erişemediği yerel önizlemelerde kullanılır.
export async function GET(
  request: Request,
  context: RouteContext<"/harita/[z]/[x]/[y]">,
) {
  const { z, x, y } = await context.params;
  const missing = () =>
    new Response(null, {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  if (
    process.env.NEXT_PUBLIC_MAP_PREVIEW !== "1" ||
    !/^(?:[3-9]|1[0-8])$/.test(z) ||
    !/^(?:0|[1-9]\d{0,5})$/.test(x) ||
    !/^(?:0|[1-9]\d{0,5})\.png$/.test(y) ||
    Number(x) >= 2 ** Number(z) ||
    parseInt(y, 10) >= 2 ** Number(z)
  )
    return missing();
  try {
    const tile = await fetch(`https://tile.openstreetmap.org/${z}/${x}/${y}`, {
      headers: { "User-Agent": "PetConnect/1.0 (PetConnect lost pet map)" },
      redirect: "error",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(9000)]),
      next: { revalidate: 604800 },
    });
    if (!tile.ok || tile.headers.get("content-type") !== "image/png")
      return missing();
    return new Response(tile.body, {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control":
          tile.headers.get("cache-control") ?? "public, max-age=604800",
      },
    });
  } catch {
    return new Response(null, {
      status: 502,
      headers: { "Cache-Control": "no-store" },
    });
  }
}
