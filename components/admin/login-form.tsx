"use client";

import { useActionState } from "react";
import { KeyRound, Lock, RotateCcw } from "lucide-react";
import {
  adminLoginAction,
  resetLoginStepAction,
  type AdminLoginActionState,
} from "@/app/(admin)/admin/actions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";

interface AdminLoginFormProps {
  initialStep: "credentials" | "totp";
  nextPath: string;
}

export function AdminLoginForm({
  initialStep,
  nextPath,
}: AdminLoginFormProps) {
  const [state, formAction, isPending] = useActionState<
    AdminLoginActionState,
    FormData
  >(adminLoginAction, { step: initialStep, error: null });

  const step = state.step;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 border-b border-border-subtle pb-3 font-mono text-[11.5px] uppercase tracking-[0.08em] text-eyebrow">
        <span
          className={
            step === "credentials"
              ? "font-medium text-primary"
              : "text-teal-text"
          }
        >
          1. Credentials
        </span>
        <span aria-hidden="true">/</span>
        <span
          className={
            step === "totp" ? "font-medium text-primary" : "text-eyebrow"
          }
        >
          2. Authenticator code
        </span>
      </div>

      {state.error ? (
        <Alert variant="destructive" data-testid="login-error">
          <AlertDescription className="mt-0">{state.error}</AlertDescription>
        </Alert>
      ) : null}

      {step === "credentials" ? (
        <form action={formAction} className="space-y-4">
          <input type="hidden" name="step" value="credentials" />
          <FormField id="admin-email" label="Email" required>
            <Input
              id="admin-email"
              name="email"
              type="email"
              compact
              required
              autoComplete="username"
              autoFocus
              placeholder="editor@example.com"
              disabled={isPending}
            />
          </FormField>

          <FormField id="admin-password" label="Password" required>
            <Input
              id="admin-password"
              name="password"
              type="password"
              compact
              required
              autoComplete="current-password"
              disabled={isPending}
            />
          </FormField>

          <Button
            type="submit"
            variant="primary"
            shape="rect"
            size="compact-wide"
            disabled={isPending}
          >
            <Lock className="h-4 w-4" aria-hidden="true" />
            <span>{isPending ? "Checking…" : "Continue"}</span>
          </Button>
        </form>
      ) : (
        <div className="space-y-4">
          <form action={formAction} className="space-y-4">
            <input type="hidden" name="step" value="totp" />
            <input type="hidden" name="next" value={nextPath} />
            <FormField
              id="admin-totp"
              label="Authenticator code"
              hint="Enter the 6-digit code from your authenticator app."
              required
            >
              <Input
                id="admin-totp"
                name="code"
                type="text"
                compact
                inputMode="numeric"
                pattern="[0-9\s\-]{6,10}"
                maxLength={10}
                required
                autoComplete="one-time-code"
                autoFocus
                placeholder="000000"
                className="h-10 font-mono text-[18px] tracking-[0.22em]"
                disabled={isPending}
              />
            </FormField>

            <Button
              type="submit"
              variant="primary"
              shape="rect"
              size="compact-wide"
              disabled={isPending}
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              <span>{isPending ? "Verifying…" : "Sign in"}</span>
            </Button>
          </form>

          <form action={resetLoginStepAction}>
            <Button
              type="submit"
              variant="ghost"
              shape="rect"
              size="compact-wide"
              disabled={isPending}
              className="h-8 text-[13px] text-eyebrow hover:text-ink"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Start over with another account</span>
            </Button>
          </form>
        </div>
      )}
    </div>
  );
}
