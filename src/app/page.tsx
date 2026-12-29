import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { Heart, Search, PawPrint, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Cards } from "@/features/guides/cards";
import { listGuides } from "@/features/guides/queries";
import {
  Features,
  SectionTitle,
  Directory,
  Stories,
  Community,
} from "@/features/explore/sections";
import { Listings, listingTypes } from "@/features/explore/listings";
import { currentUser } from "@/lib/supabase/server";
import hero from "../../public/dostlar.png";

const faq = [
  [
    "PetConnect kimler için?",
    "Hayvan sahipleri, sahiplenmeyi düşünenler, veterinerler ve barınak gönüllüleri için. Pati Rehberi’ndeki tüm yazılara ücretsiz erişebilirsin.",
  ],
  [
    "Rehberi okumak için üye olmalı mıyım?",
    "Hayır. Pati Rehberi’nde bir konu arayabilir, kategori seçebilir ve yazıları üyelik olmadan okuyabilirsin.",
  ],
  [
    "Sahiplendirme ilanlarını nasıl takip edebilirim?",
    "Yuva arayan dostların ilanlarını inceleyebilir, şehir seçebilir ve hesabınla giriş yaparak ilgilendiğin ilanları favorilerine kaydedebilirsin.",
  ],
  [
    "Sağlık soruları için ne yapmalıyım?",
    "Rehberdeki bilgiler genel bilgilendirme amaçlıdır. Dostunun sağlık durumuna özel öneriler ve acil durumlar için bir veteriner hekime başvur.",
  ],
];
async function GuideCards() {
  const guides = await listGuides();
  return <Cards items={guides.items} />;
}
function Shelf({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-5" role="status">
          <span className="sr-only">İçerik yükleniyor…</span>
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="rounded-3xl bg-foreground/5 aspect-square animate-pulse"
            />
          ))}
        </div>
      }
    >
      {children}
    </Suspense>
  );
}
export default async function Home() {
  const member = await currentUser();
  return (
    <>
      <section className="hero">
        <div className="wrap hero-inner">
          <div className="hero-copy">
            <div className="eyebrow hero-label">
              <PawPrint size={17} fill="currentColor" className="-rotate-12" />
              Evcil hayvan yaşam platformu
            </div>
            <h1>
              Her pati bir hikâye,
              <br />
              <em>
                her dost bir{" "}
                <span>
                  bağ.
                  <svg viewBox="0 0 130 16" fill="none" aria-hidden="true">
                    <path
                      d="M3 13Q58 -3 127 7Q56 3 3 13Z"
                      fill="#E9AD76"
                      stroke="#E9AD76"
                      strokeWidth="3"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
              </em>
            </h1>
            <p>
              Yeni bir dost sahiplen, kayıp patilerin yuvasına dönmesine yardım
              et ve hayvanseverlerle tanış.
            </p>
            <div className="flex items-center gap-3 sm:gap-4">
              <Button asChild size="lg">
                <Link href="/ilanlar/sahiplen">
                  <Heart />
                  Dostunu Bul
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="/ilanlar/kayip">
                  <Search />
                  Kayıp İlanları
                </Link>
              </Button>
            </div>
          </div>
          <div className="hero-art">
            <Image
              src={hero}
              alt="Yan yana uzanmış golden retriever ve tekir yavru kedi"
              preload
              sizes="(max-width:760px) 100vw, 57vw"
            />
            <svg
              aria-hidden="true"
              className="heart"
              viewBox="0 0 97 85"
              fill="none"
            >
              <path
                d="M39 73C35 60 4 31 17 17C25 8 38 17 43 36C51 16 81 -1 84 18C88 38 53 57 39 73Z"
                stroke="currentColor"
                strokeWidth="5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <svg
              aria-hidden="true"
              className="rays"
              viewBox="0 0 70 65"
              fill="none"
              stroke="#e9ad76"
              strokeWidth="6"
              strokeLinecap="round"
            >
              <path d="M46 6l9 23M16 20l22 21M5 51l23 5" />
            </svg>
          </div>
        </div>
      </section>

      <Features />
      <section className="wrap home-block" id="sahiplen">
        <SectionTitle title={listingTypes.sahiplen} to="/ilanlar/sahiplen" />
        <Shelf>
          <Listings type="sahiplen" home />
        </Shelf>
      </section>
      <div className="bg-muted">
        <section className="wrap home-block" id="kayip">
          <SectionTitle title={listingTypes.kayip} to="/ilanlar/kayip" />
          <Shelf>
            <Listings type="kayip" home />
          </Shelf>
        </section>
      </div>
      <section className="wrap home-block" id="veterinerler">
        <SectionTitle title="Veterinerler" to="/veterinerler" />
        <Shelf>
          <Directory member={!!member} />
        </Shelf>
      </section>
      <Stories />
      <section className="wrap home-block" id="topluluk">
        <SectionTitle title="Topluluk Gönderileri" to="/topluluk" />
        <Shelf>
          <Community member={!!member} />
        </Shelf>
        <Link href="/gonulluluk" className="pc-patient mt-5">
          <Heart />
          Barınakların gönüllü ve mama ihtiyaçlarını keşfet
        </Link>
      </section>
      <section className="wrap home-block border-t border-border" id="rehber">
        <SectionTitle title="Pati Rehberi" to="/rehber" />
        <Shelf>
          <GuideCards />
        </Shelf>
      </section>
      <section className="bg-muted px-6 py-16 sm:py-22" id="sorular">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-center mb-8">Sık Sorulanlar</h2>
          {faq.map(([q, a]) => (
            <details key={q} className="group border-b border-border">
              <summary className="flex items-center justify-between cursor-pointer py-5 gap-3 font-bold">
                {q}
                <Plus className="size-5 shrink-0 transition-transform group-open:rotate-45" />
              </summary>
              <p className="pb-6 leading-7 text-muted-foreground">{a}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
