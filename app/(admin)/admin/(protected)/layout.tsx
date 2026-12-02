import type { ReactNode } from "react";
import { connection } from "next/server";
import { AdminShell } from "@/components/admin/admin-shell";
import { requireAdminPage } from "@/lib/admin/auth";

export const instant = false;

export default async function ProtectedAdminLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  await connection();
  const admin = await requireAdminPage();

  return <AdminShell adminEmail={admin.email}>{children}</AdminShell>;
}
