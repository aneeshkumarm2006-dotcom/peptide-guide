"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { BrandLogo } from "@/components/site/brand-logo";
import { MobileNav, type NavItem } from "@/components/site/mobile-nav";
import { cn } from "@/lib/utils";

export const PRIMARY_NAV_ITEMS: readonly NavItem[] = [
  { label: "Peptides", href: "/peptides" },
  { label: "Goals", href: "/goals" },
  { label: "Compare", href: "/compare" },
  { label: "Tools", href: "/tools" },
  { label: "Guides", href: "/guides" },
];

const BUILT_NAV_HREFS = new Set(["/peptides", "/tools"]);

export function SiteHeader() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    function handleScroll() {
      setScrolled(window.scrollY > 8);
    }
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header
      className={cn(
        "sticky top-0 z-50 border-b transition-[border-color,background-color] duration-200",
        scrolled
          ? "border-border bg-paper/90 backdrop-blur-md"
          : "border-transparent bg-paper/82 backdrop-blur-md",
      )}
    >
      <div className="wrap flex h-[68px] items-center justify-between gap-4">
        <BrandLogo />

        <nav
          aria-label="Primary"
          className="hidden lg:flex items-center gap-0.5 mx-auto"
        >
          {PRIMARY_NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              prefetch={BUILT_NAV_HREFS.has(item.href) ? undefined : false}
              className="rounded-full px-3.5 py-2 text-[15.5px] font-normal text-ink transition-colors hover:bg-ink/[0.06] whitespace-nowrap"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2.5">
          <Link
            href="/peptides"
            className="btn btn-light btn-sm hidden sm:inline-flex"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            Search
          </Link>
          <Link
            href="#footer-newsletter"
            className="btn btn-dark btn-sm hidden md:inline-flex"
          >
            Monthly brief
          </Link>
          <MobileNav
            items={PRIMARY_NAV_ITEMS}
            searchHref="/peptides"
            newsletterHref="#footer-newsletter"
          />
        </div>
      </div>
    </header>
  );
}
