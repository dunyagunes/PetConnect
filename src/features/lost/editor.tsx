import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { LostEditor } from "./forms";
import { directory, type Listing } from "./model";
export function Editor({ item }: { item?: Listing }) {
  return (
    <section className="editor-page">
      <div className="editor-wrap">
        <Link
          href={item ? "/kayip/" + item.id : directory}
          className="more-link"
        >
          <ArrowLeft size={17} />
          {item ? "İlana dön" : "Kayıp ve Bulunanlar"}
        </Link>
        <h1>{item ? "İlanı düzenle" : "Yeni ilan oluştur"}</h1>
        <p>
          {item && !item.published
            ? "İlanın şu an yalnızca sana görünüyor. Eksik bilgileri tamamlayıp yayımlanmasına izin verebilirsin."
            : "Kaybolan veya bulduğun hayvanın tanınmasını kolaylaştıracak bilgileri ekle."}
        </p>
        <LostEditor item={item} />
      </div>
    </section>
  );
}
