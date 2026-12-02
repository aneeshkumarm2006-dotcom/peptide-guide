"use client";

import { useMemo, useRef, useState } from "react";
import {
  Bold,
  Calculator,
  Columns2,
  Eye,
  Heading2,
  Heading3,
  Info,
  Italic,
  Link2,
  List,
  ListOrdered,
  PencilLine,
  Quote,
  Sparkles,
  Table2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { countWords } from "@/lib/data/formatters";
import type { AutoLinkEntry } from "@/lib/data/types";
import { renderMarkdownToReact } from "@/lib/markdown/render";
import { cn } from "@/lib/utils";

type EditorMode = "split" | "write" | "preview";

export interface MarkdownEditorProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  minRows?: number;
  autoLinks?: readonly AutoLinkEntry[];
  currentEntity?: {
    type: "peptide" | "glossary";
    slug: string;
  };
  /** Optional word-count target displayed in the editor footer (e.g. 600 for comparisons). */
  minWords?: number;
  ariaLabel?: string;
}

interface ToolbarSnippet {
  label: string;
  icon: typeof Bold;
  apply: (
    value: string,
    selectionStart: number,
    selectionEnd: number,
  ) => { nextValue: string; cursorStart: number; cursorEnd: number };
}

function wrapSelection(
  value: string,
  start: number,
  end: number,
  before: string,
  after: string,
  placeholder: string,
) {
  const selected = value.slice(start, end) || placeholder;
  const nextValue =
    value.slice(0, start) + before + selected + after + value.slice(end);
  return {
    nextValue,
    cursorStart: start + before.length,
    cursorEnd: start + before.length + selected.length,
  };
}

function insertBlock(
  value: string,
  start: number,
  end: number,
  block: string,
) {
  const needsLeadingNewline = start > 0 && value[start - 1] !== "\n";
  const prefix = needsLeadingNewline ? "\n\n" : "";
  const nextValue = value.slice(0, start) + prefix + block + value.slice(end);
  const pos = start + prefix.length + block.length;
  return { nextValue, cursorStart: pos, cursorEnd: pos };
}

const TOOLBAR_ACTIONS: readonly ToolbarSnippet[] = [
  {
    label: "Bold",
    icon: Bold,
    apply: (v, s, e) => wrapSelection(v, s, e, "**", "**", "bold text"),
  },
  {
    label: "Italic",
    icon: Italic,
    apply: (v, s, e) => wrapSelection(v, s, e, "*", "*", "italic text"),
  },
  {
    label: "Heading 2",
    icon: Heading2,
    apply: (v, s, e) => insertBlock(v, s, e, "## Section heading\n\n"),
  },
  {
    label: "Heading 3",
    icon: Heading3,
    apply: (v, s, e) => insertBlock(v, s, e, "### Subsection heading\n\n"),
  },
  {
    label: "Bullet list",
    icon: List,
    apply: (v, s, e) => insertBlock(v, s, e, "- First point\n- Second point\n"),
  },
  {
    label: "Numbered list",
    icon: ListOrdered,
    apply: (v, s, e) => insertBlock(v, s, e, "1. Step one\n2. Step two\n"),
  },
  {
    label: "Blockquote",
    icon: Quote,
    apply: (v, s, e) => insertBlock(v, s, e, "> Quoted finding or clinical note.\n"),
  },
  {
    label: "Source link",
    icon: Link2,
    apply: (v, s, e) =>
      wrapSelection(
        v,
        s,
        e,
        "[",
        "](https://pubmed.ncbi.nlm.nih.gov/)",
        "PubMed citation",
      ),
  },
  {
    label: "Table",
    icon: Table2,
    apply: (v, s, e) =>
      insertBlock(
        v,
        s,
        e,
        "| Column A | Column B |\n| --- | --- |\n| Value 1 | Value 2 |\n",
      ),
  },
  {
    label: "Takeaways block",
    icon: Sparkles,
    apply: (v, s, e) =>
      insertBlock(
        v,
        s,
        e,
        ":::takeaways[Key takeaways]\n- First clear point.\n- Second clear point.\n:::\n",
      ),
  },
  {
    label: "Callout block",
    icon: Info,
    apply: (v, s, e) =>
      insertBlock(
        v,
        s,
        e,
        ':::callout{variant="note" title="Clinical context"}\nPlain-language context note.\n:::\n',
      ),
  },
  {
    label: "Calculator embed",
    icon: Calculator,
    apply: (v, s, e) =>
      insertBlock(v, s, e, '{{calculator peptide="bpc-157"}}\n'),
  },
];

/**
 * Reliable plain-textarea Markdown editor with formatting toolbar and live
 * preview powered by the exact public renderer (`lib/markdown/render.tsx`).
 */
export function MarkdownEditor({
  id,
  value,
  onChange,
  placeholder = "Write Markdown starting at ## headings (the page title renders the single H1)...",
  minRows = 14,
  autoLinks = [],
  currentEntity,
  minWords,
  ariaLabel = "Markdown body",
}: MarkdownEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [mode, setMode] = useState<EditorMode>("split");

  const wordCount = useMemo(() => countWords(value), [value]);

  const previewResult = useMemo(() => {
    if (!value.trim()) {
      return { element: null, error: null as string | null };
    }
    try {
      const element = renderMarkdownToReact(value, {
        autoLinks,
        currentEntity,
      });
      return { element, error: null as string | null };
    } catch (err) {
      return {
        element: null,
        error:
          err instanceof Error
            ? err.message
            : "Unable to render Markdown preview.",
      };
    }
  }, [value, autoLinks, currentEntity]);

  const handleToolbarClick = (action: ToolbarSnippet) => {
    const el = textareaRef.current;
    const start = el ? el.selectionStart : value.length;
    const end = el ? el.selectionEnd : value.length;
    const { nextValue, cursorStart, cursorEnd } = action.apply(
      value,
      start,
      end,
    );
    onChange(nextValue);

    requestAnimationFrame(() => {
      if (!textareaRef.current) return;
      textareaRef.current.focus();
      textareaRef.current.setSelectionRange(cursorStart, cursorEnd);
    });
  };

  return (
    <div
      data-slot="markdown-editor"
      className="overflow-hidden rounded-lg border border-border bg-card"
    >
      {/* Toolbar + View switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-paper-2 px-2.5 py-2">
        <div
          className="flex flex-wrap items-center gap-1"
          role="toolbar"
          aria-label="Markdown formatting toolbar"
        >
          {TOOLBAR_ACTIONS.map((action) => {
            const Icon = action.icon;
            return (
              <Button
                key={action.label}
                type="button"
                variant="ghost"
                shape="compact"
                size="icon-sm"
                title={action.label}
                aria-label={action.label}
                onClick={() => handleToolbarClick(action)}
                className="h-7 w-7 text-ink-2 hover:bg-card hover:text-primary"
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            );
          })}
        </div>

        <div
          className="inline-flex items-center rounded-md border border-border bg-card p-0.5"
          role="group"
          aria-label="Editor view mode"
        >
          {(
            [
              { key: "write", label: "Write", icon: PencilLine },
              { key: "split", label: "Split", icon: Columns2 },
              { key: "preview", label: "Preview", icon: Eye },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = mode === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setMode(item.key)}
                aria-pressed={active}
                className={cn(
                  "inline-flex items-center gap-1 rounded px-2 py-1 text-[12px] font-medium transition-colors cursor-pointer",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-eyebrow hover:text-ink",
                )}
              >
                <Icon className="h-3 w-3" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Editor & Live Preview panes */}
      <div
        className={cn(
          "grid grid-cols-1",
          mode === "split" && "xl:grid-cols-2 xl:divide-x xl:divide-border",
        )}
      >
        {mode !== "preview" ? (
          <div className="min-w-0">
            <Textarea
              ref={textareaRef}
              id={id}
              aria-label={ariaLabel}
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder={placeholder}
              rows={minRows}
              className="min-h-[300px] w-full resize-y rounded-none border-0 bg-card p-3.5 font-mono text-[13.5px] leading-[1.6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
            />
          </div>
        ) : null}

        {mode !== "write" ? (
          <div
            tabIndex={0}
            data-testid="markdown-live-preview"
            aria-label="Live Markdown preview"
            className={cn(
              "min-h-[300px] max-h-[580px] min-w-0 overflow-y-auto bg-paper/45 p-4 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-primary",
              mode === "split" && "border-t border-border xl:border-t-0",
            )}
          >
            {previewResult.error ? (
              <p className="text-[13px] font-medium text-destructive">
                Preview error: {previewResult.error}
              </p>
            ) : previewResult.element ? (
              previewResult.element
            ) : (
              <p className="text-[13.5px] text-eyebrow">
                Live preview will appear here using the public renderer.
              </p>
            )}
          </div>
        ) : null}
      </div>

      {/* Footer status bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-paper-2/75 px-3 py-1.5 text-[12px] text-eyebrow">
        <span>
          Supports GFM tables,{" "}
          <code className="font-mono text-[11.5px]">:::takeaways</code>,{" "}
          <code className="font-mono text-[11.5px]">:::callout</code>, and{" "}
          <code className="font-mono text-[11.5px]">{`{{calculator}}`}</code>.
        </span>
        <div className="flex items-center gap-2 font-mono text-[11.5px]">
          {minWords ? (
            <Badge
              variant={wordCount >= minWords ? "approved" : "warning"}
              data-testid="markdown-word-count"
            >
              {wordCount} / {minWords} words
            </Badge>
          ) : (
            <span data-testid="markdown-word-count">
              {wordCount} {wordCount === 1 ? "word" : "words"}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
