import { z } from "zod";
import Link from "next/link";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { articles } from "@/features/guides/articles";
import { listGuides } from "@/features/guides/queries";
import { Cards } from "@/features/guides/cards";

export const metadata = { title: "Pati Rehberi" };
const categories = Array.from(new Set(articles.map((a) => a.category)));
const filters = z.object({
  ara: z.string().trim().max(80).catch(""),
  konu: z.enum(categories).catch(""),
  sayfa: z.coerce.number().int().positive().max(10000).catch(1),
});
export default async function Guides({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { ara, konu, sayfa } = filters.parse(await searchParams);
  const { items, pages, current } = await listGuides(ara, konu, sayfa);
  return (
    <section className="wrap py-14">
      <h1>Pati Rehberi</h1>
      <form
        className="my-9 flex flex-wrap items-center gap-3"
        key={ara + konu}
        action="/rehber"
      >
        <Input
          className="flex-1 min-w-52 max-w-md"
          name="ara"
          defaultValue={ara}
          placeholder="Rehberde ara"
          aria-label="Rehberde ara"
          maxLength={80}
        />
        <select
          className="border border-border bg-background h-12 rounded-xl px-3"
          aria-label="Kategori"
          name="konu"
          defaultValue={konu}
        >
          <option value="">Tüm konular</option>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <Button type="submit">
          <Search />
          Ara
        </Button>
        {(ara || konu) && (
          <Link className="text-primary underline" href="/rehber">
            Temizle
          </Link>
        )}
      </form>
      {items.length ? (
        <Cards heading="h2" items={items} />
      ) : (
        <p>
          Bu arama için yazı bulunamadı. Başka bir kelime veya konu
          seçebilirsin.
        </p>
      )}
      {pages > 1 && (
        <nav
          className="flex justify-center gap-2 mt-12"
          aria-label="Rehber sayfaları"
        >
          {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
            <Button
              key={n}
              asChild
              size="icon"
              variant={current === n ? "default" : "outline"}
            >
              <Link
                href={{ pathname: "/rehber", query: { ara, konu, sayfa: n } }}
                aria-current={current === n ? "page" : undefined}
              >
                {n}
              </Link>
            </Button>
          ))}
        </nav>
      )}
    </section>
  );
}
