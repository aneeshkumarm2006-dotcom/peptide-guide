"use client";

import { ErrorBoundaryContent } from "@/components/site/error-boundary-content";

export default function SiteErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <ErrorBoundaryContent error={error} reset={reset} />;
}
