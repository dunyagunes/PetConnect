import { redirect } from "next/navigation";
import { requireAccount } from "@/lib/supabase/server";
import { roles } from "@/features/account/roles";
export default async function Panel() {
  const { profile } = await requireAccount();
  redirect(roles[profile.role].path);
}
