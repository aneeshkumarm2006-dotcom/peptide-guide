import type { ComponentPropsWithoutRef, ReactNode } from "react";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { KeyTakeaways } from "@/components/site/key-takeaways";
import { MiniReconstitutionCalculator } from "@/components/tools/mini-reconstitution-calculator";
import { cn } from "@/lib/utils";

export interface MarkdownCalculatorEmbedProps {
  peptide?: string;
  vial?: string;
  water?: string;
  dose?: string;
}

/**
 * Interactive mini reconstitution calculator rendered by `{{calculator peptide="..."}}`
 * Markdown blocks (replaces the Stage 3 placeholder).
 */
export function MarkdownCalculatorEmbed({
  peptide,
  vial,
  water,
  dose,
}: MarkdownCalculatorEmbedProps) {
  return (
    <MiniReconstitutionCalculator
      peptide={peptide}
      vial={vial}
      water={water}
      dose={dose}
    />
  );
}

interface CustomBlockProps {
  title?: string;
  eyebrow?: string;
  variant?: "note" | "caution";
  children?: ReactNode;
}

function TakeawaysBlock({ title, eyebrow, children }: CustomBlockProps) {
  return (
    <div className="my-6" data-md-block="takeaways">
      <KeyTakeaways variant="takeaways" title={title} eyebrow={eyebrow}>
        {children}
      </KeyTakeaways>
    </div>
  );
}

function CalloutBlock({
  title,
  eyebrow,
  variant = "note",
  children,
}: CustomBlockProps) {
  return (
    <div className="my-6" data-md-block="callout" data-variant={variant}>
      <KeyTakeaways
        variant={variant === "caution" ? "caution" : "note"}
        title={title}
        eyebrow={eyebrow}
      >
        {children}
      </KeyTakeaways>
    </div>
  );
}

function MarkdownAnchor({
  href,
  children,
  className,
  ...rest
}: ComponentPropsWithoutRef<"a"> & {
  "data-autolink"?: string;
  "data-autolink-slug"?: string;
}) {
  const isAutolink = Boolean(rest["data-autolink"]);
  const linkClass = cn(
    "text-primary underline underline-offset-3 transition-colors hover:text-primary-hover",
    isAutolink
      ? "decoration-accent decoration-dotted hover:decoration-solid"
      : "decoration-primary/40 hover:decoration-primary",
    className,
  );

  if (!href) {
    return <span className={className}>{children}</span>;
  }

  if (href.startsWith("#")) {
    return (
      <a href={href} className={className} {...rest}>
        {children}
      </a>
    );
  }

  if (href.startsWith("/")) {
    return (
      <Link href={href} prefetch={false} className={linkClass} {...rest}>
        {children}
      </Link>
    );
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(linkClass, "inline-flex items-baseline gap-1")}
      {...rest}
    >
      <span>{children}</span>
      <ExternalLink className="h-3 w-3 shrink-0 self-center" aria-hidden="true" />
    </a>
  );
}

export const markdownComponents = {
  // Body Markdown headings never emit a second H1 (PageShell owns the page H1).
  h1: ({ className, ...props }: ComponentPropsWithoutRef<"h2">) => (
    <h2
      className={cn(
        "group heading-section mt-10 mb-3 scroll-mt-24 first:mt-0",
        className,
      )}
      {...props}
    />
  ),
  h2: ({ className, ...props }: ComponentPropsWithoutRef<"h2">) => (
    <h2
      className={cn(
        "group heading-section mt-10 mb-3 scroll-mt-24 first:mt-0",
        className,
      )}
      {...props}
    />
  ),
  h3: ({ className, ...props }: ComponentPropsWithoutRef<"h3">) => (
    <h3
      className={cn(
        "group heading-sub mt-7 mb-2.5 scroll-mt-24 first:mt-0",
        className,
      )}
      {...props}
    />
  ),
  h4: ({ className, ...props }: ComponentPropsWithoutRef<"h4">) => (
    <h4
      className={cn(
        "group mt-6 mb-2 scroll-mt-24 font-sans text-[16px] font-semibold leading-[1.35] text-ink",
        className,
      )}
      {...props}
    />
  ),
  p: ({ className, ...props }: ComponentPropsWithoutRef<"p">) => (
    <p
      className={cn(
        "my-4 max-w-[70ch] text-[16px] leading-[1.68] text-body first:mt-0 last:mb-0",
        className,
      )}
      {...props}
    />
  ),
  ul: ({ className, ...props }: ComponentPropsWithoutRef<"ul">) => (
    <ul
      className={cn(
        "my-4 max-w-[70ch] list-disc space-y-2 pl-5 text-[15.5px] leading-[1.62] text-body marker:text-primary first:mt-0 last:mb-0",
        className,
      )}
      {...props}
    />
  ),
  ol: ({ className, ...props }: ComponentPropsWithoutRef<"ol">) => (
    <ol
      className={cn(
        "my-4 max-w-[70ch] list-decimal space-y-2 pl-5 text-[15.5px] leading-[1.62] text-body marker:font-mono marker:text-[13.5px] marker:text-primary first:mt-0 last:mb-0",
        className,
      )}
      {...props}
    />
  ),
  li: ({ className, ...props }: ComponentPropsWithoutRef<"li">) => (
    <li className={cn("pl-1", className)} {...props} />
  ),
  blockquote: ({
    className,
    ...props
  }: ComponentPropsWithoutRef<"blockquote">) => (
    <blockquote
      className={cn(
        "my-5 max-w-[70ch] border-l-[3px] border-accent bg-paper-2/70 py-3 pr-4 pl-4 text-[15.5px] leading-[1.6] text-ink-2 rounded-r-xl",
        className,
      )}
      {...props}
    />
  ),
  hr: ({ className, ...props }: ComponentPropsWithoutRef<"hr">) => (
    <hr className={cn("my-8 border-border", className)} {...props} />
  ),
  strong: ({ className, ...props }: ComponentPropsWithoutRef<"strong">) => (
    <strong className={cn("font-semibold text-ink", className)} {...props} />
  ),
  code: ({ className, ...props }: ComponentPropsWithoutRef<"code">) => (
    <code
      className={cn(
        "rounded-md border border-border-subtle bg-paper-2 px-1.5 py-0.5 font-mono text-[13.5px] text-ink",
        className,
      )}
      {...props}
    />
  ),
  pre: ({ className, ...props }: ComponentPropsWithoutRef<"pre">) => (
    <pre
      className={cn(
        "my-5 overflow-x-auto rounded-2xl border border-border bg-paper-2 p-4 font-mono text-[13px] leading-[1.55] text-ink",
        className,
      )}
      {...props}
    />
  ),
  table: ({ className, ...props }: ComponentPropsWithoutRef<"table">) => (
    <div
      tabIndex={0}
      className="my-6 w-full overflow-x-auto rounded-2xl border border-border bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <table
        className={cn(
          "w-full border-collapse text-left text-[14.5px] leading-[1.5]",
          className,
        )}
        {...props}
      />
    </div>
  ),
  thead: ({ className, ...props }: ComponentPropsWithoutRef<"thead">) => (
    <thead
      className={cn(
        "border-b border-border bg-paper-2 font-mono text-[11.5px] uppercase tracking-[0.08em] text-eyebrow",
        className,
      )}
      {...props}
    />
  ),
  tbody: ({ className, ...props }: ComponentPropsWithoutRef<"tbody">) => (
    <tbody className={cn("divide-y divide-border-subtle", className)} {...props} />
  ),
  th: ({ className, ...props }: ComponentPropsWithoutRef<"th">) => (
    <th className={cn("px-4 py-3 font-medium whitespace-nowrap", className)} {...props} />
  ),
  td: ({ className, ...props }: ComponentPropsWithoutRef<"td">) => (
    <td className={cn("px-4 py-3 text-body align-top", className)} {...props} />
  ),
  a: MarkdownAnchor,
  "mpg-takeaways": TakeawaysBlock,
  "mpg-callout": CalloutBlock,
  "mpg-calculator": MarkdownCalculatorEmbed,
};
