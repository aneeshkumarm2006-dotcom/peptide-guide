"use client";

import { useActionState } from "react";
import { Lock } from "lucide-react";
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
          <Input
            id="admin-password"
            name="password"
            type="password"
            compact
            autoComplete="current-password"
            disabled={isPending}
          />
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
