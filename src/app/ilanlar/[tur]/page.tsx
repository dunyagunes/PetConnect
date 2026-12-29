import { AdoptionDirectory } from "@/features/adoption/directory";
import { z } from "zod";
import { notFound } from "next/navigation";
import { LostDirectory } from "@/features/lost/directory";
type Props = PageProps<"/ilanlar/[tur]">;
const paramsSchema = z.enum(["sahiplen", "kayip"]);
export async function generateMetadata({ params }: Props) {
  const type = paramsSchema.safeParse((await params).tur);
  return {
    title: type.success
      ? type.data === "kayip"
        ? "Kayıp ve Bulunanlar"
        : "Yuva Arayan Dostlar"
      : "İlanlar",
  };
}
export default async function Page({ params, searchParams }: Props) {
  const type = paramsSchema.safeParse((await params).tur);
  if (!type.success) notFound();
  if (type.data === "sahiplen")
    return <AdoptionDirectory params={await searchParams} />;
  return <LostDirectory params={await searchParams} />;
}
