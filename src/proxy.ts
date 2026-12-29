import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { configured, supabaseSettings } from "@/lib/supabase/env";
import { roles } from "@/features/account/roles";
import type { Database } from "@/lib/supabase/database";

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const panel = path === "/panel" || path.startsWith("/panel/");
  const protectedPage =
    panel ||
    path === "/bildirimler" ||
    path.startsWith("/bildirimler/") ||
    /^\/topluluk\/(uye|yeni|duzenle|takip|kayitlar|engeller|bildirimler|denetim)(\/|$)/.test(
      path,
    ) ||
    path === "/randevular" ||
    path === "/klinik-yonetimi" ||
    path === "/bakim" ||
    path === "/pets" ||
    path.startsWith("/pets/") ||
    path === "/kayip/ilanlarim" ||
    path === "/kayip/yeni" ||
    /^\/kayip\/[^/]+\/duzenle$/.test(path) ||
    path.startsWith("/mesajlar") ||
    path === "/adoption/yonetim" ||
    path === "/adoption/yeni" ||
    /^\/adoption\/[^/]+\/duzenle$/.test(path) ||
    path === "/hesap" ||
    path.startsWith("/hesap/") ||
    path === "/cikis";
  let response = NextResponse.next({ request });
  function go(pathname: string, suspended = false) {
    const url = request.nextUrl.clone();
    url.pathname = pathname;
    url.search = suspended ? "?hesap=askida" : "";
    const target = NextResponse.redirect(url, 303);
    response.cookies.getAll().forEach((cookie) => target.cookies.set(cookie));
    target.headers.set("Cache-Control", "private, no-store");
    return target;
  }
  if (!configured) return protectedPage ? go("/giris") : response;
  const { url, key } = supabaseSettings();
  const db = createServerClient<Database>(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(changes, headers) {
        changes.forEach(({ name, value }) => request.cookies.set(name, value));
        const previous = response;
        response = NextResponse.next({ request });
        previous.cookies
          .getAll()
          .forEach((cookie) => response.cookies.set(cookie));
        changes.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
        Object.entries(headers).forEach(([name, value]) =>
          response.headers.set(name, value),
        );
        response.headers.set("Cache-Control", "private, no-store");
      },
    },
  });
  const { data } = await db.auth.getClaims();
  const id = data?.claims?.sub;
  if (id) {
    const { data: active } = await db.rpc("account_active");
    if (active === false) {
      await db.auth.signOut({ scope: "local" });
      return go("/giris", true);
    }
  }
  if (protectedPage && !id) return go("/giris");
  if (protectedPage) response.headers.set("Cache-Control", "private, no-store");
  if (id && panel && request.method === "GET" && !request.headers.has("rsc")) {
    const { data: profile } = await db
      .from("profiles")
      .select("role")
      .eq("id", id)
      .single();
    if (profile && path !== roles[profile.role].path)
      return go(roles[profile.role].path);
  }
  return response;
}
export const config = {
  matcher: [
    "/((?!realtime/v1/websocket|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|webp|woff2)$).*)",
  ],
};
