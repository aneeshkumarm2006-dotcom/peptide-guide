import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps extends React.ComponentProps<"input"> {
  compact?: boolean;
}

export function Input({
  className,
  type,
  compact = false,
  ...props
}: InputProps) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "flex w-full border border-input bg-card text-ink placeholder:text-eyebrow/85 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50",
        compact
          ? "h-9 rounded-lg px-3 text-[14px]"
          : "h-11 rounded-xl px-3.5 text-[15px]",
        className,
      )}
      {...props}
    />
  );
}
