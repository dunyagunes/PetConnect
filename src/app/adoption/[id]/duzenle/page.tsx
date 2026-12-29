import { ownListing } from "@/features/adoption/access";
import { Editor } from "@/features/adoption/forms";
import { redirect } from "next/navigation";
import Link from "next/link";
export const metadata = { title: "İlanı Düzenle" };
export default async function Edit({
  params,
}: PageProps<"/adoption/[id]/duzenle">) {
  const item = await ownListing((await params).id);
  const path = "/adoption/" + item.id;
  if (item.moderated || item.status !== "open") redirect(path);
  return (
    <section className="editor-page">
      <div className="editor-wrap">
        <Link href={path} className="more-link">
          ← İlana dön
        </Link>
        <h1>İlanı Düzenle</h1>
        <p>
          Değişiklikler yayımlanan ilanda görünür. Özel hayvan kartın korunur.
        </p>
        <Editor item={item} />
      </div>
    </section>
  );
}
