import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap border font-sans font-medium leading-none transition-[transform,background-color,border-color,color,box-shadow] duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 cursor-pointer [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        dark: "border-transparent bg-ink-2 text-white hover:bg-ink hover:shadow-[0_8px_20px_rgba(12,26,36,0.16)]",
        primary:
          "border-transparent bg-primary text-primary-foreground hover:bg-primary-hover hover:shadow-[0_8px_20px_rgba(14,90,122,0.2)]",
        light:
          "border-border bg-card text-ink hover:bg-muted hover:border-[#C5D1D6]",
        ghost:
          "border-transparent bg-transparent text-ink hover:bg-ink/[0.06]",
        destructive:
          "border-transparent bg-destructive text-destructive-foreground hover:bg-[#821E1E]",
      },
      shape: {
        pill: "rounded-full",
        rect: "rounded-lg",
        compact: "rounded-md",
      },
      size: {
        default: "h-[46px] px-6 text-[15.5px]",
        sm: "h-[38px] px-[18px] text-[14.5px]",
        icon: "h-10 w-10 p-0",
        wide: "h-[46px] w-full px-6 text-[15.5px]",
        compact: "h-8 px-3 text-[13px]",
        "compact-wide": "h-9 w-full px-4 text-[14px]",
        "icon-sm": "h-8 w-8 p-0",
      },
    },
    defaultVariants: {
      variant: "dark",
      shape: "pill",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export function Button({
  className,
  variant,
  shape,
  size,
  asChild = false,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot.Root : "button";
  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, shape, size }), className)}
      {...props}
    />
  );
}

export { buttonVariants };
