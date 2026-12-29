import { notFound } from "next/navigation";
import { requireAccount } from "@/lib/supabase/server";
import { snapshot } from "./data";
import { requestSchema } from "./model";
import { Messenger } from "./messenger";
export async function Messages({ room }: { room?: string }) {
  const { user } = await requireAccount();
  const query = requestSchema.safeParse({ room });
  if (!query.success) notFound();
  const data = await snapshot(query.data);
  if (room && !data.current) notFound();
  return (
    <Messenger key={user.id + (room ?? "")} user={user.id} initial={data} />
  );
}
