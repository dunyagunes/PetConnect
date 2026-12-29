import { requireAccount } from "@/lib/supabase/server";
import { Editor } from "@/features/adoption/forms";
import { directory } from "@/features/adoption/model";
import Link from "next/link";
export const metadata = { title: "İlan Oluştur" };
export default async function Create() {
  const { db, user } = await requireAccount();
  const { data, error } = await db
    .from("pets")
    .select("id,name,species,breed,sex,birth_date")
    .eq("owner_id", user.id)
    .order("name");
  if (error) throw new Error("Hayvan kartları alınamadı.");
  return (
    <section className="editor-page">
      <div className="editor-wrap">
        <Link className="more-link" href={directory}>
          ← Tüm ilanlar
        </Link>
        <h1>İlan Oluştur</h1>
        <p>
          Bir dostun yuvasını bulmasına yardımcı ol. Mevcut kartını seçebilir
          veya yeni bir kart oluşturabilirsin.
        </p>
        <Editor pets={data} />
      </div>
    </section>
  );
}
