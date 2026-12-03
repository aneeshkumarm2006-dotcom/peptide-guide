"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeftRight,
  BookOpen,
  ExternalLink,
  FileEdit,
  FileText,
  FlaskConical,
  GitCompareArrows,
  Layers,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Scale,
  ScrollText,
  ShieldCheck,
  Target,
  UserCheck,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { logoutAdminAction } from "@/app/(admin)/admin/actions";
import { BrandMark } from "@/components/site/brand-logo";
import { Button } from "@/components/ui/button";
import {
  ADMIN_NAV_GROUPS,
  ADMIN_SECTIONS,
  type AdminSectionKey,
} from "@/lib/admin/sections";
import { SITE_NAME } from "@/lib/site";
import { cn } from "@/lib/utils";

const SECTION_ICONS: Record<AdminSectionKey, LucideIcon> = {
  peptides: FlaskConical,
  blends: Layers,
  goals: Target,
  comparisons: GitCompareArrows,
  glossary: BookOpen,
  posts: FileText,
  pages: ShieldCheck,
  studies: ScrollText,
  regulatory: Scale,
  people: UserCheck,
  corrections: FileEdit,
  redirects: ArrowLeftRight,
  messages: Mail,
  subscribers: Users,
};

interface AdminShellProps {
  adminEmail: string;
  children: ReactNode;
}

function getCurrentPageLabel(pathname: string): string {
  if (pathname === "/admin" || pathname === "/admin/") {
    return "Dashboard";
  }
  const matched = ADMIN_SECTIONS.find(
    (section) =>
      pathname === section.href || pathname.startsWith(`${section.href}/`),
  );
  return matched ? matched.label : "Admin";
}

export function AdminShell({ adminEmail, children }: AdminShellProps) {
  const pathname = usePathname();
  const [openMenuPath, setOpenMenuPath] = useState<string | null>(null);
  const mobileMenuOpen = openMenuPath === pathname;

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenMenuPath(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileMenuOpen]);

  const closeMenu = () => setOpenMenuPath(null);
  const openMenu = () => setOpenMenuPath(pathname);

  const currentLabel = getCurrentPageLabel(pathname);

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-[52px] shrink-0 items-center justify-between border-b border-sidebar-border px-4">
        <Link
          href="/admin"
          onClick={closeMenu}
          className="inline-flex items-center gap-2 font-sans text-[14px] font-semibold tracking-[-0.01em] text-ink"
        >
          <BrandMark className="h-[16px] w-[28px]" />
          <span>Admin</span>
        </Link>
        <span className="rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[10.5px] uppercase tracking-[0.08em] text-eyebrow">
          Editor
        </span>
      </div>

      <nav
        aria-label="Admin navigation"
        className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4"
      >
        <div>
          <Link
            href="/admin"
            onClick={closeMenu}
            aria-current={pathname === "/admin" ? "page" : undefined}
            className={cn(
              "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13.5px] font-medium transition-colors",
              pathname === "/admin"
                ? "bg-sidebar-accent text-primary"
                : "text-ink-2 hover:bg-muted/70 hover:text-ink",
            )}
          >
            <LayoutDashboard className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Dashboard</span>
          </Link>
        </div>

        {ADMIN_NAV_GROUPS.map((group) => {
          const items = ADMIN_SECTIONS.filter((s) => s.group === group.key);
          return (
            <div key={group.key} className="space-y-1">
              <p className="px-2.5 font-mono text-[10.5px] font-medium uppercase tracking-[0.12em] text-eyebrow">
                {group.label}
              </p>
              <ul className="space-y-0.5">
                {items.map((section) => {
                  const Icon = SECTION_ICONS[section.key];
                  const active =
                    pathname === section.href ||
                    pathname.startsWith(`${section.href}/`);
                  return (
                    <li key={section.key}>
                      <Link
                        href={section.href}
                        prefetch={false}
                        onClick={closeMenu}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13.5px] transition-colors",
                          active
                            ? "bg-sidebar-accent font-medium text-primary"
                            : "text-ink-2 hover:bg-muted/70 hover:text-ink",
                        )}
                      >
                        <Icon
                          className="h-4 w-4 shrink-0 opacity-85"
                          aria-hidden="true"
                        />
                        <span className="truncate">{section.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      <div className="shrink-0 border-t border-sidebar-border p-2.5">
        <Link
          href="/"
          prefetch={false}
          onClick={closeMenu}
          className="flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-[13px] text-eyebrow transition-colors hover:bg-muted/70 hover:text-ink"
        >
          <span>View {SITE_NAME}</span>
          <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-paper text-ink">
      <a className="skip" href="#admin-main">
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside className="hidden w-[232px] shrink-0 border-r border-sidebar-border bg-sidebar lg:sticky lg:top-0 lg:block lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileMenuOpen ? (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Admin navigation drawer"
        >
          <div
            className="fixed inset-0 bg-ink/35"
            onClick={closeMenu}
          />
          <aside className="relative z-10 flex w-[256px] max-w-[82vw] flex-col border-r border-sidebar-border bg-sidebar">
            <div className="absolute right-2 top-2">
              <Button
                type="button"
                variant="ghost"
                shape="compact"
                size="icon-sm"
                onClick={closeMenu}
                aria-label="Close navigation menu"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      {/* Right column: top bar + main content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-[52px] shrink-0 items-center justify-between gap-3 border-b border-border bg-card px-4 lg:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <Button
              type="button"
              variant="light"
              shape="compact"
              size="icon-sm"
              onClick={openMenu}
              aria-label="Open navigation menu"
              className="lg:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </Button>
            <div className="flex min-w-0 items-center gap-2 text-[13.5px]">
              <span className="hidden font-mono text-[11.5px] uppercase tracking-[0.08em] text-eyebrow sm:inline">
                {SITE_NAME}
              </span>
              <span
                className="hidden text-border sm:inline"
                aria-hidden="true"
              >
                /
              </span>
              <span className="truncate font-semibold text-ink">
                {currentLabel}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <span
              className="hidden max-w-[220px] truncate font-mono text-[12px] text-eyebrow sm:inline"
              title={adminEmail}
              data-testid="admin-email"
            >
              {adminEmail}
            </span>
            <form action={logoutAdminAction}>
              <Button
                type="submit"
                variant="light"
                shape="compact"
                size="compact"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Log out</span>
              </Button>
            </form>
          </div>
        </header>

        <main
          id="admin-main"
          className="min-w-0 flex-1 px-4 py-5 lg:px-6 lg:py-6"
        >
          <div className="mx-auto w-full max-w-[1280px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
