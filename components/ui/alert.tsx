import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const alertVariants = cva(
  "rounded-lg border px-3.5 py-2.5 text-[13.5px] leading-snug",
  {
    variants: {
      variant: {
        neutral: "border-border bg-paper-2 text-ink-2",
        info: "border-status-compoundable-border bg-status-compoundable-bg text-status-compoundable-fg",
        success:
          "border-status-approved-border bg-status-approved-bg text-status-approved-fg",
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

export interface AlertProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof alertVariants> {}

export function Alert({ className, variant, ...props }: AlertProps) {
  return (
    <div
      data-slot="alert"
      role="alert"
      className={cn(alertVariants({ variant }), className)}
      {...props}
    />
  );
}

export function AlertTitle({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      data-slot="alert-title"
      className={cn("font-semibold", className)}
      {...props}
    />
  );
}

export function AlertDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="alert-description"
      className={cn("mt-0.5 text-[13px]", className)}
      {...props}
    />
  );
}
