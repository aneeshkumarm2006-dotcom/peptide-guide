"use server";

import { redirect } from "next/navigation";
import {
  getRequestClientIp,
  requireAdmin,
  sanitizeAdminNextPath,
  verifyAdminCodeLogin,
  verifyAdminPasswordLogin,
} from "@/lib/admin/auth";
import { getAdminSession } from "@/lib/admin/session";

export interface AdminLoginActionState {
  error: string | null;
}

/** Signs in with email plus either the password or the authenticator code. */
export async function adminLoginAction(
  _prevState: AdminLoginActionState,
  formData: FormData,
): Promise<AdminLoginActionState> {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const code = String(formData.get("code") ?? "").trim();
  const nextPath = sanitizeAdminNextPath(
    formData.get("next") ? String(formData.get("next")) : null,
  );

  if (!password && !code) {
    return { error: "Enter your password or an authenticator code." };
  }

  const ip = await getRequestClientIp();
  const result = password
    ? await verifyAdminPasswordLogin({ email, password, ip })
    : await verifyAdminCodeLogin({ email, code, ip });

  if (!result.ok) {
    return { error: result.error };
  }

  redirect(nextPath);
}

export async function logoutAdminAction(): Promise<void> {
  await requireAdmin();
  const session = await getAdminSession();
  session.destroy();
  redirect("/admin/login");
}
