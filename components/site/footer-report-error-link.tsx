"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Flag } from "lucide-react";

/**
 * Footer "Report an error" link that automatically appends the current page
 * path so `/contact` pre-fills the referring Page URL on every route.
 */
export function FooterReportErrorLink() {
  const pathname = usePathname();
  const includePage =
    pathname &&
    pathname.startsWith("/") &&
    !pathname.startsWith("/contact") &&
    !pathname.startsWith("/admin");

  const href = includePage
    ? `/contact?type=error&page=${encodeURIComponent(pathname)}`
    : "/contact?type=error";

  return (
    <Link
      href={href}
      prefetch={false}
      className="inline-flex items-center gap-1.5 font-medium text-primary transition-colors hover:text-primary-hover"
    >
      <Flag className="h-3.5 w-3.5" aria-hidden="true" />
      Report an error
    </Link>
  );
}
