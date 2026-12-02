import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AdminLoginForm } from "@/components/admin/login-form";
import { BrandMark } from "@/components/site/brand-logo";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  getAuthenticatedAdmin,
  sanitizeAdminNextPath,
} from "@/lib/admin/auth";
import {
  extractValidPendingMfa,
  getAdminSession,
} from "@/lib/admin/session";
import { SITE_NAME } from "@/lib/site";

export const instant = false;

export const metadata: Metadata = {
  title: "Sign in",
  description: `Sign in to ${SITE_NAME} admin.`,
  robots: {
    index: false,
    follow: false,
  },
};

interface AdminLoginPageProps {
  searchParams: Promise<{ next?: string | string[] }>;
}

export default async function AdminLoginPage({
  searchParams,
}: AdminLoginPageProps) {
  await connection();

  const existingAdmin = await getAuthenticatedAdmin();
  if (existingAdmin) {
    redirect("/admin");
  }

  const [session, resolvedParams] = await Promise.all([
    getAdminSession(),
    searchParams,
  ]);
  const pendingMfa = extractValidPendingMfa(session);
  const rawNext = Array.isArray(resolvedParams.next)
    ? resolvedParams.next[0]
    : resolvedParams.next;
  const nextPath = sanitizeAdminNextPath(rawNext);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-[380px] space-y-5">
        <div className="flex items-center justify-between">
          <div className="inline-flex items-center gap-2.5">
            <BrandMark className="h-[18px] w-[31px]" />
            <span className="font-sans text-[15px] font-semibold tracking-[-0.01em] text-ink">
              {SITE_NAME}
            </span>
          </div>
          <span className="rounded-md border border-border bg-card px-2 py-0.5 font-mono text-[11px] uppercase tracking-[0.08em] text-eyebrow">
            Admin
          </span>
        </div>

        <Card>
          <CardHeader className="block space-y-1">
            <h1 className="font-sans text-[18px] font-semibold tracking-[-0.015em] text-ink">
              Admin sign in
            </h1>
            <p className="text-[13px] text-eyebrow">
              Restricted to the site editor. Password and authenticator code
              required.
            </p>
          </CardHeader>
          <CardContent>
            <AdminLoginForm
              initialStep={pendingMfa ? "totp" : "credentials"}
              nextPath={nextPath}
            />
          </CardContent>
        </Card>

        <p className="text-center text-[12.5px] text-eyebrow">
          <Link
            href="/"
            className="underline decoration-border underline-offset-4 hover:text-primary"
          >
            Return to {SITE_NAME}
          </Link>
        </p>
      </div>
    </main>
  );
}
