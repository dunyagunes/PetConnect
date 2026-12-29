import { Editor } from "@/features/lost/editor";
import { requireAccount } from "@/lib/supabase/server";
export const metadata = { title: "Kayıp veya bulunan hayvan ilanı oluştur" };
export default async function Page() {
  await requireAccount();
  return <Editor />;
}
