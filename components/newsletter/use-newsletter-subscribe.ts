"use client";

import { useState, type FormEvent } from "react";
import { usePathname } from "next/navigation";
import { subscribeNewsletterAction } from "@/app/newsletter/actions";
import { useTurnstileField } from "@/components/site/use-turnstile-field";
import { writeBrowserNewsletterCookie } from "@/lib/newsletter/cookie";
import {
  NEWSLETTER_EMAIL_ERROR,
  isPlausibleEmail,
  normalizeNewsletterEmail,
  normalizeSourcePage,
} from "@/lib/newsletter/client-validate";
import type { NewsletterPlacement } from "@/lib/schemas/forms";

export interface UseNewsletterSubscribeOptions {
  placement: NewsletterPlacement;
  onSuccess?: () => void;
}

export function useNewsletterSubscribe({
  placement,
  onSuccess,
}: UseNewsletterSubscribeOptions) {
  const pathname = usePathname();
  const [email, setEmail] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitPhase, setSubmitPhase] = useState<
    "idle" | "verifying" | "submitting"
  >("idle");
  const [feedback, setFeedback] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  const turnstile = useTurnstileField(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;

    setFeedback(null);

    // Quick client-side check; the server action validates again with zod.
    const normalizedEmail = normalizeNewsletterEmail(email);
    if (!isPlausibleEmail(normalizedEmail)) {
      setFeedback({ kind: "error", text: NEWSLETTER_EMAIL_ERROR });
      return;
    }

    setIsSubmitting(true);

    try {
      let verifiedToken = turnstile.token;
      if (honeypot.trim().length === 0 && !verifiedToken) {
        setSubmitPhase("verifying");
        verifiedToken = await turnstile.ensureToken(10_000);
      }

      setSubmitPhase("submitting");
      const result = await subscribeNewsletterAction({
        email: normalizedEmail,
        sourcePage: normalizeSourcePage(pathname),
        placement,
        website: honeypot,
        turnstileToken: verifiedToken,
      });

      if (!result.ok) {
        setFeedback({ kind: "error", text: result.error });
        turnstile.reset();
        return;
      }

      writeBrowserNewsletterCookie("subscribed");
      setEmail("");
      setFeedback({ kind: "success", text: result.message });
      turnstile.reset();
      onSuccess?.();
    } catch {
      setFeedback({
        kind: "error",
        text: "Could not submit right now. Please try again.",
      });
      turnstile.reset();
    } finally {
      setIsSubmitting(false);
      setSubmitPhase("idle");
    }
  }

  return {
    email,
    setEmail,
    honeypot,
    setHoneypot,
    isSubmitting,
    submitPhase,
    feedback,
    turnstile,
    handleSubmit,
  };
}
