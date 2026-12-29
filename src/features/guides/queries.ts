import "server-only";
import { cache } from "react";
import { articles, findArticles } from "./articles";
import { z } from "zod";
import { unstable_cache } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database";
import { configured, supabaseSettings } from "@/lib/supabase/env";
// Ortak önbellekte oturum çerezi veya kişisel arama metni bulunmaz.
function publicGuides() {
  const { url, key } = supabaseSettings();
  return createClient<Database>(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

const article = z.object({
  slug: z.string(),
  category: z.string(),
  photo: z.string().regex(/^\d+$/),
  title: z.string(),
  intro: z.string(),
  steps: z.array(z.array(z.string()).length(2)),
});
const columns = "slug,category,photo,title,intro,steps";

export const readGuide = cache(async (slug: string) => {
  if (!configured) return articles.find((a) => a.slug === slug);
  const db = publicGuides();
  const { data, error } = await db
    .from("guides")
    .select(columns)
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw new Error("Rehber okunamadı.");
  return data ? article.parse(data) : null;
});

async function queryGuides(query: string, category: string, page: number) {
  // Kurulumdan önce yalnızca uygulamayla dağıtılan herkese açık yazılar okunabilir.
  if (!configured) return findArticles(query, category, page);
  const db = publicGuides();
  const request = () => {
    let q = db
      .from("guides")
      .select(columns, { count: "exact" })
      .order("position");
    if (category) q = q.eq("category", category);
    if (query) {
      const term = query.toLocaleLowerCase("tr-TR").replace(/[\\%_*]/g, "\\$&");
      q = q.like("search_text", "%" + term + "%");
    }
    return q;
  };
  const { data, error, count } = await request().range(
    (page - 1) * 4,
    page * 4 - 1,
  );
  if (page > 1 && error?.code === "PGRST103")
    return queryGuides(query, category, 1);
  if (error) throw new Error("Rehber yüklenemedi.");
  const pages = Math.max(1, Math.ceil((count ?? 0) / 4));
  if (page > pages) return queryGuides(query, category, pages);
  return { items: article.array().parse(data), current: page, pages };
}

const published = unstable_cache(
  (category: string, page: number) => queryGuides("", category, page),
  ["public-guides-v1", configured ? supabaseSettings().url : "offline"],
  { revalidate: 300, tags: ["guides"] },
);
export function listGuides(query = "", category = "", page = 1) {
  if (!configured || query || page > 25)
    return queryGuides(query, category, page);
  return published(category, page);
}
