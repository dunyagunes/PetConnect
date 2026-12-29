import { requireAccount } from "@/lib/supabase/server";
import { ProfileEditor } from "@/features/pets/editor";
export const metadata = { title: "Yeni dost ekle" };
export default async function Page() {
  await requireAccount();
  return <ProfileEditor />;
}
