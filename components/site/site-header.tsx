"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search } from "lucide-react";
import { BrandLogo } from "@/components/site/brand-logo";
import { MobileNav, type NavItem } from "@/components/site/mobile-nav";
import { SearchDialog } from "@/components/site/search-dialog";
import { cn } from "@/lib/utils";

export const LAST_PUBLIC_PATH_STORAGE_KEY = "mpg:last-public-path" as const;

export const PRIMARY_NAV_ITEMS: readonly NavItem[] = [
  { label: "Peptides", href: "/peptides" },
  { label: "Categories", href: "/categories" },
  { label: "Compare", href: "/compare" },
  { label: "Tools", href: "/tools" },
  { label: "Guides", href: "/guides" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  // Record the most recent public page path so client-side navigation to `/contact`
  // can pre-fill the referring page URL even when SPA transitions do not update document.referrer.
  useEffect(() => {
    if (
      !pathname ||
      !pathname.startsWith("/") ||
      pathname === "/contact" ||
      pathname.startsWith("/contact/") ||
      pathname.startsWith("/admin") ||
      pathname.startsWith("/newsletter")
    ) {
      return;
    }
    try {
      window.sessionStorage.setItem(LAST_PUBLIC_PATH_STORAGE_KEY, pathname);
    } catch {
      // Ignore storage failures in restricted browsing contexts.
    }
  }, [pathname]);

  useEffect(() => {
    function handleScroll() {
      setScrolled(window.scrollY > 8);
    }
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <>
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
                className="rounded-full px-3.5 py-2 text-[15.5px] font-normal text-ink transition-colors hover:bg-ink/[0.06] whitespace-nowrap"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={searchOpen}
              aria-keyshortcuts="Control+K Meta+K"
              data-testid="header-search-trigger"
              className="btn btn-light btn-sm hidden sm:inline-flex"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              <span>Search</span>
              <kbd className="ml-1 rounded border border-border bg-paper-2 px-1.5 py-0.5 font-mono text-[11px] font-normal text-eyebrow">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search site"
              aria-haspopup="dialog"
              aria-expanded={searchOpen}
              data-testid="header-search-trigger-mobile"
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-border bg-card text-ink transition-colors hover:bg-muted sm:hidden"
            >
              <Search className="h-4.5 w-4.5" aria-hidden="true" />
            </button>

            <Link
              href="#footer-newsletter"
              className="btn btn-dark btn-sm hidden md:inline-flex"
            >
              Monthly brief
            </Link>

            <MobileNav
              items={PRIMARY_NAV_ITEMS}
              onOpenSearch={() => setSearchOpen(true)}
              newsletterHref="#footer-newsletter"
            />
          </div>
        </div>
      </header>

      <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
    </>
  );
}
