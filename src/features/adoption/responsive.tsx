"use client";
import { useEffect, useRef } from "react";
export function ResponsiveFilters({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const query = matchMedia("(min-width: 841px)");
    function sync() {
      if (ref.current) ref.current.open = query.matches;
    }
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);
  return (
    <details ref={ref} className="search-filters" open>
      {children}
    </details>
  );
}
