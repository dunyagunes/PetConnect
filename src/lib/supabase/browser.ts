import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "./database";
import { supabaseSettings } from "./env";
export function browserClient() {
  const { url, key } = supabaseSettings();
  return createBrowserClient<Database>(url, key);
}

let bridge: ReturnType<typeof browserClient> | undefined;
export function realtimeClient() {
  const { url, key } = supabaseSettings();
  const host = new URL(url).hostname;
  const local = ["localhost", "127.0.0.1", "[::1]"];
  if (!local.includes(host) || local.includes(location.hostname))
    return browserClient();
  // Uzak tarayıcının kendi localhost adresine oturum gönderme.
  return (bridge ??= createBrowserClient<Database>(location.origin, key, {
    isSingleton: false,
    cookieOptions: { name: "sb-" + host.split(".")[0] + "-auth-token" },
    auth: { autoRefreshToken: false, detectSessionInUrl: false },
  }));
}
