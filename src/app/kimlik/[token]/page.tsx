import { notFound } from "next/navigation";
import { z } from "zod";
import { PawPrint, ShieldCheck } from "lucide-react";
import { configured } from "@/lib/supabase/env";
import { serverClient } from "@/lib/supabase/server";
import { Photo } from "@/features/explore/controls";
import { sexName } from "@/features/pets/model";
export const metadata = {
  title: "Dijital pati kimliği",
  robots: { index: false, follow: false },
  referrer: "no-referrer" as const,
};
export default async function Page({ params }: PageProps<"/kimlik/[token]">) {
  const { token } = await params;
  if (!configured || !z.uuid().safeParse(token).success) notFound();
  const db = await serverClient();
  const { data: pet, error } = await db
    .rpc("pet_identity", { code: token })
    .maybeSingle();
  if (error) throw Error("Kimlik okunamadı.");
  if (!pet) notFound();
  return (
    <section className="pc-public">
      <article>
        <p className="eyebrow">
          <PawPrint size={17} />
          PetConnect · Dijital kimlik
        </p>
        <div className="pc-portrait">
          {pet.portrait ? (
            <Photo
              src={"data:image/webp;base64," + pet.portrait}
              alt={pet.name}
            />
          ) : (
            <PawPrint size={60} />
          )}
        </div>
        <h1>{pet.name}</h1>
        <p className="mt-2 mb-7 font-semibold">
          {[pet.species, pet.breed, sexName(pet.sex)]
            .filter(Boolean)
            .join(" · ")}
        </p>
        <div className="lf-safe">
          <ShieldCheck className="shrink-0" />
          Bu kimlik yalnızca tanıtım bilgilerini gösterir.
        </div>
      </article>
    </section>
  );
}
