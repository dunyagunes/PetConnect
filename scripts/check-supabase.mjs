// İstemcinin kullandığı yayımlanabilir anahtarla salt okunur kontrol.
// Sonuçta anahtar, kullanıcı bilgisi ve satır içeriği yazdırılmaz.
import { createClient } from "@supabase/supabase-js";
import { supabaseSettings } from "../src/lib/supabase/env.ts";

async function check() {
  const { url, key } = supabaseSettings();
  const db = createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  for (const table of [
    "guides",
    "adoption_listings",
    "lost_found_listings",
    "clinics",
    "volunteer_listings",
  ]) {
    const { error } = await db
      .from(table)
      .select(table === "guides" ? "slug" : "id", { head: true })
      .limit(1);
    if (error)
      throw new Error(
        table +
          " okunamadı. Proje adresini, anahtarı ve migration durumunu kontrol edin.",
      );
  }
  for (const table of [
    "admin_events",
    "profiles",
    "pets",
    "conversations",
    "conversation_members",
    "messages",
    "health_records",
    "expenses",
    "care_members",
    "care_tasks",
    "volunteer_applications",
    "lost_sightings",
    "pet_weights",
    "pet_memories",
    "pet_health_grants",
    "appointments",
    "appointment_reviews",
    "vet_hours",
    "availability_slots",
    "social_blocks",
    "saved_posts",
    "reports",
    "notifications",
    "notification_preferences",
    "posts",
    "comments",
    "follows",
    "likes",
  ]) {
    const { error } = await db.from(table).select("*").limit(0);
    if (error?.code !== "42501")
      throw new Error(table + " için anonim erişim engeli doğrulanamadı.");
  }
  if ((await db.rpc("admin_metrics")).error?.code !== "42501")
    throw new Error("Anonim yönetim erişimi kapalı olmalı.");
  if ((await db.rpc("chat_rooms").limit(0)).error?.code !== "42501")
    throw new Error("Sohbetlere anonim erişim engeli doğrulanamadı.");
  if ((await db.rpc("social_feed").limit(0)).error)
    throw new Error("Topluluk akışı sorgulanamadı.");
  const { error } = await db.rpc("vet_directory").limit(0);
  if (error) throw new Error("Veteriner dizini sorgulanamadı.");
  console.log(
    "Supabase bağlantısı, veteriner dizini, topluluk akışı, 5 açık tablo ve 28 özel tablonun anonim erişim engeli doğrulandı.",
  );
}
check().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
