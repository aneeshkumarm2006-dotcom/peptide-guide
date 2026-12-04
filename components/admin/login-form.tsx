"use client";

import { useActionState, useState } from "react";
import { Eye, EyeOff, Lock } from "lucide-react";
import {
  adminLoginAction,
  type AdminLoginActionState,
} from "@/app/(admin)/admin/actions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";

interface AdminLoginFormProps {
  nextPath: string;
}

export function AdminLoginForm({ nextPath }: AdminLoginFormProps) {
  const [state, formAction, isPending] = useActionState<
    AdminLoginActionState,
    FormData
  >(adminLoginAction, { error: null });
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="space-y-4">
      {state.error ? (
        <Alert variant="destructive" data-testid="login-error">
          <AlertDescription className="mt-0">{state.error}</AlertDescription>
        </Alert>
      ) : null}

      <form action={formAction} className="space-y-4">
        <input type="hidden" name="next" value={nextPath} />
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

        <FormField id="admin-password" label="Password">
          <div className="relative">
            <Input
              id="admin-password"
              name="password"
              type={showPassword ? "text" : "password"}
              compact
              autoComplete="current-password"
              // Hide Edge's built-in reveal icon so only one eye shows.
              className="pr-10 [&::-ms-reveal]:hidden"
              disabled={isPending}
            />
            <button
              type="button"
              onClick={() => setShowPassword((shown) => !shown)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              disabled={isPending}
              className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-lg text-eyebrow hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </FormField>

        <div
          className="flex items-center gap-3 font-mono text-[11.5px] uppercase tracking-[0.08em] text-eyebrow"
          aria-hidden="true"
        >
          <span className="h-px flex-1 bg-border-subtle" />
          or
          <span className="h-px flex-1 bg-border-subtle" />
        </div>

        <FormField
          id="admin-totp"
          label="Authenticator code"
          hint="The 6-digit code from your authenticator app."
        >
          <Input
            id="admin-totp"
            name="code"
            type="text"
            compact
            inputMode="numeric"
            pattern="[0-9\s\-]{6,10}"
            maxLength={10}
            autoComplete="one-time-code"
            placeholder="000000"
            className="font-mono tracking-[0.22em]"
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
          <span>{isPending ? "Checking…" : "Sign in"}</span>
        </Button>
      </form>
    </div>
  );
}
