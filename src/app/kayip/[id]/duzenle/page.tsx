import { Editor } from "@/features/lost/editor";
import { readListing } from "@/features/lost/access";
import { notFound } from "next/navigation";
export const metadata = { title: "İlanı düzenle" };
export default async function Page({
  params,
}: PageProps<"/kayip/[id]/duzenle">) {
  const item = await readListing((await params).id, true);
  if (item.moderated || item.status !== "open") notFound();
  return <Editor item={item} />;
}
