"use client";

import { useEffect } from "react";

/** Opens the collapsed part of a references list when a citation points into it. */
function revealReference(id: string): HTMLElement | null {
  if (!id.startsWith("ref-")) return null;
  const target = document.getElementById(id);
  const details = target?.closest("details");
  if (details && !details.open) details.open = true;
  return target;
}

/**
 * In-text citations link to `#ref-{id}`. References past the first few sit in
 * a closed <details>, so open it before the browser scrolls (on click) and
 * again for direct visits or back/forward navigation (on hashchange).
 */
export function ReferenceAutoOpen() {
  useEffect(() => {
    function fromHash() {
      const id = decodeURIComponent(window.location.hash.slice(1));
      revealReference(id)?.scrollIntoView({ block: "center" });
    }

    function onClick(event: MouseEvent) {
      const link = (event.target as Element | null)?.closest?.('a[href^="#ref-"]');
      const href = link?.getAttribute("href");
      if (href) revealReference(decodeURIComponent(href.slice(1)));
    }

    fromHash();
    window.addEventListener("hashchange", fromHash);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("hashchange", fromHash);
      document.removeEventListener("click", onClick, true);
    };
  }, []);

  return null;
}
