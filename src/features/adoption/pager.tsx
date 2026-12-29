import Link from "next/link";
import { Button } from "@/components/ui/button";
export function Pager({
  path,
  params = {},
  page,
  count,
  size = 10,
}: {
  path: string;
  params?: Record<string, string>;
  page: number;
  count: number | null;
  size?: number;
}) {
  const pages = Math.ceil((count ?? 0) / size);
  if (page === 1 && pages <= 1) return null;
  const href = (sayfa: number) => ({
    pathname: path,
    query: { ...params, sayfa },
  });
  return (
    <nav
      aria-label="Sayfalar"
      className="flex gap-3 justify-center items-center mt-8 text-sm font-semibold"
    >
      {page > 1 && (
        <Button asChild variant="outline">
          <Link href={href(page - 1)}>Önceki</Link>
        </Button>
      )}
      {page} / {Math.max(page, pages)}
      {pages > page && (
        <Button asChild>
          <Link href={href(page + 1)}>Sonraki</Link>
        </Button>
      )}
    </nav>
  );
}
