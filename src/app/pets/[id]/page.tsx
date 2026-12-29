import Link from "next/link";
import { z } from "zod";
import { notFound } from "next/navigation";
import { ArrowLeft, Pencil, PawPrint, QrCode, ShieldCheck } from "lucide-react";
import { pageNumber } from "@/features/adoption/model";
import { Photo } from "@/features/explore/controls";
import { petAccess } from "@/features/pets/access";
import {
  displayDay,
  tabs,
  href,
  tabQuery,
  sexName,
  type Tab,
} from "@/features/pets/model";
import { Sections } from "@/features/pets/sections";
import { Code, Mutation } from "@/features/pets/client";
import { Version } from "@/features/pets/editor";
import { managePet } from "@/features/pets/actions";
export const metadata = {
  title: "Dijital kimlik ve sağlık",
  robots: { index: false },
};
export default async function Page({
  params,
  searchParams,
}: PageProps<"/pets/[id]">) {
  const { id } = await params;
  const access = await petAccess(id, true);
  if (!access) notFound();
  const filter = await searchParams;
  const tab = tabQuery.parse(filter.sekme);
  const page = pageNumber.parse(filter.sayfa);
  const visible = (Object.keys(tabs) as Tab[]).filter(
    (k) => access.owner || !["bakim", "album", "izin"].includes(k),
  );
  if (!visible.includes(tab)) notFound();
  const { pet } = access;
  const own = access.owner ? access.pet : null;
  return (
    <div className="pc-page">
      <div className="wrap">
        <div className="flex flex-wrap gap-3 justify-between mb-6">
          <Link href="/pets" className="more-link">
            <ArrowLeft size={17} />
            Patili dostlarım
          </Link>
          {own && (
            <Link className="more-link" href={"/pets/" + id + "/duzenle"}>
              <Pencil size={16} />
              Profili düzenle
            </Link>
          )}
        </div>
        <article className="pc-pass">
          <div className="pc-portrait">
            {own?.photo_path ? (
              <Photo
                src={"/medya/pet-photos/" + own.photo_path}
                alt={pet.name}
              />
            ) : (
              <PawPrint size={58} />
            )}
          </div>
          <div className="pc-details">
            <p className="eyebrow">
              <PawPrint size={15} />
              {own ? "Dijital pati kimliği" : "Yetkili veteriner görünümü"}
            </p>
            <h1>{pet.name}</h1>
            <p>
              {[pet.species, pet.breed, sexName(pet.sex)]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <div className="pc-facts">
              <span>
                Doğum tarihi
                <strong>
                  {pet.birth_date ? displayDay(pet.birth_date) : "Belirtilmedi"}
                </strong>
              </span>
              {own && (
                <span>
                  Mikroçip
                  {own.microchip ? (
                    <details>
                      <summary>Numarayı göster</summary>
                      <strong>{own.microchip}</strong>
                    </details>
                  ) : (
                    <strong>Belirtilmedi</strong>
                  )}
                </span>
              )}
            </div>
          </div>
          {own &&
            (own.qr_code ? (
              <Code token={own.qr_code} />
            ) : (
              <p className="pc-off">
                <QrCode />
                QR paylaşımı kapalı
              </p>
            ))}
        </article>
        {own ? (
          <details className="pc-settings">
            <summary>
              <QrCode size={16} />
              QR paylaşımını yönet
            </summary>
            <div className="pc-box">
              <p className="pc-hint">
                Bağlantıya sahip kişiler adı, fotoğrafı, türü, cinsi ve
                cinsiyeti görebilir. Kodu yenilersen eski bağlantı çalışmaz.
              </p>
              <Mutation
                action={managePet}
                style="compact"
                label={own.qr_code ? "Kodu yenile" : "QR kimliğini etkinleştir"}
              >
                <Version pet={own} />
                <input type="hidden" name="action" value="issue" />
                <label>
                  <input type="checkbox" required value="yes" name="confirm" />
                  Yeni bağlantıyla paylaşımı onaylıyorum.
                </label>
              </Mutation>
              {own.qr_code && (
                <Mutation
                  action={managePet}
                  style="compact"
                  label="Paylaşımı kapat"
                >
                  <Version pet={own} />
                  <input type="hidden" name="action" value="disable" />
                  <input type="hidden" name="confirm" value="yes" />
                </Mutation>
              )}
            </div>
          </details>
        ) : (
          <p className="lf-safe mt-4">
            <ShieldCheck />
            İzin süresince sağlık kayıtlarını inceleyebilir ve aşı
            ekleyebilirsin.
          </p>
        )}
        <nav className="pc-tabs" aria-label="Profil bölümleri">
          {visible.map((k) => (
            <Link
              key={k}
              href={href(id, k)}
              aria-current={k === tab ? "page" : undefined}
              scroll={false}
            >
              {tabs[k]}
            </Link>
          ))}
        </nav>
        <div className="pc-content">
          <Sections
            key={tab + page}
            id={id}
            vaccine={z.uuid().safeParse(filter.asi).data}
            ownerId={own?.owner_id}
            tab={tab}
            page={page}
          />
        </div>
      </div>
    </div>
  );
}
