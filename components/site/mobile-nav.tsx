"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Menu, Search, X } from "lucide-react";
import { BrandLogo } from "@/components/site/brand-logo";
import { cn } from "@/lib/utils";

export interface NavItem {
  label: string;
  href: string;
}

interface MobileNavProps {
  items: readonly NavItem[];
  onOpenSearch: () => void;
  newsletterHref: string;
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function MobileNav({
  items,
  onOpenSearch,
  newsletterHref,
}: MobileNavProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const panel = panelRef.current;
    const trigger = triggerRef.current;

    const focusables = panel
      ? Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR))
      : [];
    // Focus the close button (or first focusable element) inside the modal drawer
    const closeBtn = panel?.querySelector<HTMLElement>("[data-mobile-close]");
    (closeBtn ?? focusables[0])?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        trigger?.focus();
        return;
      }

      if (event.key !== "Tab" || !panel) return;

      const currentFocusables = Array.from(
        panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      );
      if (currentFocusables.length === 0) return;

      const first = currentFocusables[0];
      const last = currentFocusables[currentFocusables.length - 1];

      if (event.shiftKey) {
        if (
          document.activeElement === first ||
          !panel.contains(document.activeElement)
        ) {
          event.preventDefault();
          last.focus();
        }
      } else if (
        document.activeElement === last ||
        !panel.contains(document.activeElement)
      ) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  function closeAndRestoreFocus() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  return (
    <div className="lg:hidden">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-expanded={open}
        aria-controls="mobile-nav-drawer"
        aria-label="Open navigation menu"
        className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card text-ink transition-colors hover:bg-muted cursor-pointer"
      >
        <Menu className="h-5 w-5" aria-hidden="true" />
      </button>

      {open ? (
        <>
          <div
            aria-hidden="true"
            onClick={closeAndRestoreFocus}
            className="fixed inset-0 z-50 bg-ink/30"
          />
          <div
            ref={panelRef}
            id="mobile-nav-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Site navigation"
            className={cn(
              "fixed inset-x-0 top-0 z-50 border-b border-border bg-paper-2 pb-6 shadow-[0_20px_36px_rgba(12,26,36,0.14)]",
            )}
          >
            <div className="wrap flex h-[68px] items-center justify-between gap-4 border-b border-border-subtle">
              <BrandLogo />
              <button
                type="button"
                data-mobile-close
                onClick={closeAndRestoreFocus}
                aria-label="Close navigation menu"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card text-ink transition-colors hover:bg-muted cursor-pointer"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="wrap pt-2">
              <nav aria-label="Mobile primary">
                <ul className="divide-y divide-border-subtle">
                  {items.map((item) => (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        prefetch={false}
                        onClick={() => setOpen(false)}
                        className="block py-3.5 text-[17px] font-medium text-ink transition-colors hover:text-primary"
                      >
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>

              <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onOpenSearch();
                  }}
                  className="btn btn-light btn-sm btn-wide"
                >
                  <Search className="h-4 w-4" aria-hidden="true" />
                  Search site
                </button>
                <Link
                  href={newsletterHref}
                  onClick={() => setOpen(false)}
                  className="btn btn-dark btn-sm btn-wide"
                >
                  Monthly brief
                </Link>
              </div>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
