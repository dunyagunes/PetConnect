import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
export const metadata = { title: "Hakkımızda" };
export default function About() {
  return (
    <section className="wrap grid md:grid-cols-2 gap-12 py-16 items-center">
      <div className="space-y-6">
        <div className="eyebrow">Hakkımızda</div>
        <h1>Her pati bir hikâye, her dost bir bağ.</h1>
        <p className="leading-8">
          Bir hayvanı sahiplenmeye karar verdiğinde pek çok soruyla
          karşılaşırsın. Evini nasıl hazırlayacaksın? Yeni dostuna ne kadar
          zaman tanımalısın? PetConnect, bu kararları daha bilinçli vermene
          yardımcı olmak için doğdu.
        </p>
        <p className="leading-8">
          İlk adımımız Pati Rehberi. Zamanla hayvan sahiplerini, veterinerleri
          ve barınakları aynı platformda buluşturmayı hedefliyoruz.
        </p>
        <Button asChild>
          <Link href="/rehber">Pati Rehberi’ne Git</Link>
        </Button>
      </div>
      <Image
        src="/rehber/145077.jpg"
        width={900}
        height={600}
        className="rounded-3xl"
        alt="Çimenlerin üzerinde birbirine sarılıp uyuyan kedi ve köpek"
        sizes="(max-width: 840px) 92vw, 768px"
      />
    </section>
  );
}
