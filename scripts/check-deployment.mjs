// Vercel ortamı derleme öncesinde sağlanır. Yerel .env.local dosyasını okumayın.
import { isIP } from "node:net";
import { supabaseSettings } from "../src/lib/supabase/env.ts";

const unsafe = Object.keys(process.env).some(
  (name) =>
    name.startsWith("NEXT_PUBLIC_") &&
    /SECRET|SERVICE_ROLE|PASSWORD|PRIVATE_KEY|ACCESS_TOKEN|DATABASE_URL|JWT_KEY/.test(
      name,
    ),
);
if (unsafe) {
  throw Error("Gizli bir ayar NEXT_PUBLIC_ öneki taşıyor. Derleme durduruldu.");
}
if (
  process.env.NEXT_PUBLIC_MAP_PREVIEW &&
  process.env.NEXT_PUBLIC_MAP_PREVIEW !== "0"
) {
  throw Error("Vercel üzerinde NEXT_PUBLIC_MAP_PREVIEW kapalı olmalı.");
}
const { url, key } = supabaseSettings();
const { hostname, protocol } = new URL(url);
if (
  protocol !== "https:" ||
  !hostname.includes(".") ||
  isIP(hostname) ||
  /\.(localhost|local|invalid|example|test)\.?$/.test(hostname) ||
  hostname.includes("proje_referansi") ||
  /BURAYA_|CHANGE_ME|YOUR_KEY/i.test(key)
) {
  throw Error(
    "Supabase için HTTPS proje adresini ve Publishable key değerini kontrol edin.",
  );
}
console.log(
  "Vercel için genel değişkenlerin biçimi uygun. Bağlantı ayrıca db:check ile sınanır.",
);
