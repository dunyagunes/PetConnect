import type { NextRequest } from "next/server";
import { z } from "zod";
import { currentUser, serverClient } from "@/lib/supabase/server";
import { configured } from "@/lib/supabase/env";
// Eski kayıt onayı şablonundaki bağlantıları yalnızca kayıt için kabul et.
export async function GET(request: NextRequest) {
  const token = z
    .string()
    .regex(/^[a-zA-Z0-9_-]{32,256}$/)
    .safeParse(request.nextUrl.searchParams.get("token_hash"));
  let path = "/eposta-dogrula?onay=gecersiz";
  if (await currentUser()) path = "/panel";
  else if (configured && token.success) {
    const db = await serverClient();
    const { data, error } = await db.auth.verifyOtp({
      type: "signup",
      token_hash: token.data,
    });
    if (!error && data.user?.email_confirmed_at) path = "/panel";
  }
  return new Response(null, {
    status: 303,
    headers: {
      Location: path,
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
