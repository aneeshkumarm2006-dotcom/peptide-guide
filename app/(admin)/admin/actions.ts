"use server";

import { redirect } from "next/navigation";
import {
  getRequestClientIp,
  requireAdmin,
  sanitizeAdminNextPath,
  verifyAdminCredentialsStep,
  verifyAdminTotpStep,
} from "@/lib/admin/auth";
import { getAdminSession } from "@/lib/admin/session";

export interface AdminLoginActionState {
  step: "credentials" | "totp";
  error: string | null;
}

export async function adminLoginAction(
  prevState: AdminLoginActionState,
  formData: FormData,
): Promise<AdminLoginActionState> {
  const step = String(formData.get("step") ?? prevState.step);
  const ip = await getRequestClientIp();

  if (step === "totp") {
    const code = String(formData.get("code") ?? "");
    const nextPath = sanitizeAdminNextPath(
      formData.get("next") ? String(formData.get("next")) : null,
    );

    const result = await verifyAdminTotpStep({ code, ip });
    if (!result.ok) {
      return {
        step: result.step,
        error: result.error,
      };
    }

    redirect(nextPath);
  }

  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const result = await verifyAdminCredentialsStep({ email, password, ip });

  if (!result.ok) {
    return {
      step: result.step,
      error: result.error,
    };
  }

  return {
    step: "totp",
    error: null,
  };
}

export async function resetLoginStepAction(): Promise<void> {
  const session = await getAdminSession();
  session.destroy();
  redirect("/admin/login");
}

export async function logoutAdminAction(): Promise<void> {
  await requireAdmin();
  const session = await getAdminSession();
  session.destroy();
  redirect("/admin/login");
}
