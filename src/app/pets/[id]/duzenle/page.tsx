import { notFound } from "next/navigation";
import { petAccess } from "@/features/pets/access";
import { ProfileEditor } from "@/features/pets/editor";
export const metadata = { title: "Profili düzenle" };
export default async function Page({
  params,
}: PageProps<"/pets/[id]/duzenle">) {
  const access = await petAccess((await params).id);
  if (!access?.owner) notFound();
  return <ProfileEditor pet={access.pet} />;
}
