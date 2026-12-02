import Link from "next/link";
import { SITE_NAME } from "@/lib/site";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  className?: string;
}

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 38 22"
      aria-hidden="true"
      focusable="false"
      className={cn("h-[21px] w-[36px] shrink-0 overflow-visible", className)}
    >
      <path
        d="M5.5 15 L19 6.5 L32.5 14"
        fill="none"
        stroke="#5E9FCB"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="5.5" cy="15" r="4.1" fill="#0E5A7A" />
      <circle cx="19" cy="6.5" r="4.6" fill="#1FA59C" />
      <circle cx="32.5" cy="14" r="4.1" fill="#5E9FCB" />
    </svg>
  );
}

export function BrandLogo({ className }: BrandLogoProps) {
  return (
    <Link
      href="/"
      aria-label={`${SITE_NAME} home`}
      className={cn(
        "inline-flex items-center gap-2.5 font-serif text-[21px] sm:text-[23px] font-medium leading-none tracking-[-0.025em] text-ink whitespace-nowrap",
        className,
      )}
    >
      <BrandMark />
      <span>{SITE_NAME}</span>
    </Link>
  );
}
