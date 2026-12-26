import type { ComponentProps } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva } from "class-variance-authority";
import { twMerge } from "tailwind-merge";
const style = cva(
  "inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors disabled:opacity-40",
  {
    variants: {
      variant: {
        primary: "bg-[#62ebbf] text-[#081a15] hover:bg-[#91f6d5]",
        outline: "border border-[#32404b] hover:bg-[#222e36]",
      },
    },
    defaultVariants: { variant: "primary" },
  },
);
export function Button({
  asChild = false,
  variant,
  className,
  ...props
}: ComponentProps<"button"> & {
  asChild?: boolean;
  variant?: "primary" | "outline";
}) {
  const Tag = asChild ? Slot : "button";
  return <Tag className={twMerge(style({ variant }), className)} {...props} />;
}
