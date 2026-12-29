import { guideAlt } from "@/features/guides/photos";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { readGuide } from "@/features/guides/queries";
import { ArrowLeft } from "lucide-react";
type Props = { params: Promise<{ slug: string }> };
async function getArticle({ params }: Props) {
  const { slug } = await params;
  return (await readGuide(slug)) ?? notFound();
}
export async function generateMetadata(props: Props) {
  const { title, intro } = await getArticle(props);
  return { title, description: intro };
}
export default async function ArticlePage(props: Props) {
  const a = await getArticle(props);
  return (
    <article className="mx-auto max-w-3xl px-6 py-12">
      <Link
        className="text-primary font-bold flex gap-2 items-center mb-9"
        href="/rehber"
      >
        <ArrowLeft size={18} />
        Pati Rehberi
      </Link>
      <div className="eyebrow">{a.category}</div>
      <h1 className="my-5">{a.title}</h1>
      <p className="text-lg text-muted-foreground leading-relaxed">{a.intro}</p>
      <Image
        width={900}
        height={600}
        src={"/rehber/" + a.photo + ".jpg"}
        alt={guideAlt(a.photo)}
        sizes="(max-width: 840px) 92vw, 768px"
        className="my-8 rounded-3xl"
      />
      {a.steps.map(([title, detail]) => (
        <section key={title} className="my-8">
          <h2 className="text-2xl mb-3">{title}</h2>
          <p className="leading-8 text-muted-foreground">{detail}</p>
        </section>
      ))}
    </article>
  );
}
