import { cn } from "@/lib/utils";
import type { ComponentProps } from "react";
export function Input({ className, ...props }: ComponentProps<"input">) {
  return (
    <input
      data-slot="input"
      className={cn(
        "h-12 w-full min-w-0 rounded-xl border border-border bg-background px-4 font-medium text-base placeholder:text-muted-foreground/80 file:mr-2 file:font-bold file:text-primary file:cursor-pointer file:h-full",
        className,
      )}
      {...props}
    />
  );
}
