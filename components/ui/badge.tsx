import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[11.5px] font-medium leading-tight whitespace-nowrap",
  {
    variants: {
      variant: {
        neutral: "border-border bg-paper-2 text-ink-2",
        primary: "border-accent-2 bg-accent-2-tint text-primary",
        teal: "border-accent/35 bg-teal-tint text-teal-text",
        approved:
          "border-status-approved-border bg-status-approved-bg text-status-approved-fg",
        compoundable:
          "border-status-compoundable-border bg-status-compoundable-bg text-status-compoundable-fg",
        warning:
          "border-status-research-border bg-status-research-bg text-status-research-fg",
        destructive:
          "border-status-restricted-border bg-status-restricted-bg text-status-restricted-fg",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span
      data-slot="badge"
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  );
}

export { badgeVariants };
