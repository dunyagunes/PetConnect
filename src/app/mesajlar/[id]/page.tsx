import { Messages } from "@/features/chat/page";
export const metadata = { title: "Görüşme" };
export default async function Chat({ params }: PageProps<"/mesajlar/[id]">) {
  return <Messages room={(await params).id} />;
}
