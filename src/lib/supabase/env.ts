import { z } from "zod";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
const settings = z
  .object({
    url: z.url({ protocol: /^https?$/ }).refine((value) => {
      const parsed = new URL(value);
      return (
        !parsed.username &&
        !parsed.password &&
        !parsed.search &&
        !parsed.hash &&
        parsed.pathname === "/" &&
        (parsed.protocol === "https:" ||
          ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname))
      );
    }),
    key: z.string().regex(/^sb_publishable_[\w-]+$/),
  })
  .safeParse({ url, key });

const problem =
  "Supabase proje adresini ve sb_publishable_ ile başlayan yayımlanabilir anahtarı kontrol edin.";
// İki değişken de boşsa yalnızca herkese açık rehber önizlemesi kullanılabilir.
if ((url || key) && !settings.success) throw new Error(problem);
export const configured = settings.success;
export function supabaseSettings() {
  if (!settings.success) throw new Error(problem);
  return settings.data;
}
