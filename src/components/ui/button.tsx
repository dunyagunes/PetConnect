import type { ComponentProps } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex max-w-full items-center justify-center gap-2.5 text-center leading-snug rounded-full font-bold transition-colors disabled:opacity-60 disabled:pointer-events-none [&_svg]:shrink-0 [&_svg]:size-[1.14em]",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90",
        outline:
          "border border-foreground/25 text-foreground hover:bg-foreground/5",
        ghost: "hover:bg-foreground/5 text-foreground",
      },
      size: {
        default: "min-h-11 py-2 px-6 text-sm",
        lg: "min-h-[54px] py-2.5 px-7 text-[15px]",
        icon: "size-10 shrink-0 text-lg",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);
export function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}
