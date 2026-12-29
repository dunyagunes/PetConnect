import { guideAlt } from "./photos";
import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import type { Article } from "./articles";
export function Cards({
  items,
  heading: Heading = "h3",
}: {
  items: Article[];
  heading?: "h2" | "h3";
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
      {items.map((a) => (
        <Link className="group" key={a.slug} href={"/rehber/" + a.slug}>
          <div className="relative aspect-[1.48] rounded-[22px] overflow-hidden bg-muted">
            <Image
              src={"/rehber/" + a.photo + ".jpg"}
              alt={guideAlt(a.photo)}
              fill
              sizes="(min-width:1024px) 24vw, (min-width:640px) 47vw, 90vw"
              className="object-cover transition-transform duration-500 group-hover:scale-105"
            />
            <span className="absolute left-4 top-4 rounded-full bg-white/95 text-[#263D35] px-3.5 py-1.5 text-xs font-bold">
              {a.category}
            </span>
          </div>
          <Heading className="font-sans mt-4 flex items-start gap-4 text-lg font-extrabold leading-snug tracking-tight group-hover:text-primary">
            {a.title}
            <ArrowUpRight className="ml-auto mt-0.5 size-5 shrink-0 text-brand" />
          </Heading>
        </Link>
      ))}
    </div>
  );
}
