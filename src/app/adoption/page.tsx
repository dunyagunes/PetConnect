import { redirect } from "next/navigation";
import { directory } from "@/features/adoption/model";
export default function Page() {
  redirect(directory);
}
