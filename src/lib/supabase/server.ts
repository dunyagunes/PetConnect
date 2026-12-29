import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { cache } from "react";
import { redirect, notFound } from "next/navigation";
import { configured, supabaseSettings } from "./env";
import type { Database, Role } from "./database";

export const serverClient = cache(async () => {
  const store = await cookies();
  const { url, key } = supabaseSettings();
  return createServerClient<Database>(url, key, {
    cookies: {
      getAll: () => store.getAll(),
      setAll(changes) {
        try {
          for (const { name, value, options } of changes)
            store.set(name, value, options);
        } catch (error) {
          // Salt okunur Server Component bağlamında yenilemeyi proxy yapar.
          if (!(
            error instanceof Error &&
            error.message.includes("Cookies can only be modified")
          ))
            throw error;
        }
      },
    },
  });
});
export const currentUser = cache(async () => {
  if (!configured) return null;
  const db = await serverClient();
  const { data } = await db.auth.getUser();
  if (!data.user?.email_confirmed_at) return null;
  const state = await db.rpc("account_active");
  if (state.error) throw Error("Hesap durumu doğrulanamadı.");
  return state.data ? data.user : null;
});
const activeAccount = cache(async () => {
  const user = await currentUser();
  if (!user) redirect("/giris");
  const db = await serverClient();
  const { data: profile, error } = await db
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();
  if (error) throw new Error("Profil okunamadı.");
  return { user, profile, db };
});
export async function requireAccount(roles?: readonly Role[]) {
  const account = await activeAccount();
  if (roles && !roles.includes(account.profile.role)) notFound();
  return account;
}
