"use client";

import { useState, type ReactNode } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  Info,
  Link2,
  Lock,
  Printer,
  RotateCcw,
} from "lucide-react";
import type { Basis, CalcWarning, RoundedDrawOption, SplitDraws } from "@/lib/calc";
import { formatCalcNumber } from "@/components/tools/calc-format";
import { cn } from "@/lib/utils";

export interface InstrumentNumberFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (next: string) => void;
  unitLabel?: string;
  unitSlot?: ReactNode;
  placeholder?: string;
  hint?: string;
  error?: string;
  className?: string;
}

/**
 * Aligned DM Mono numeric field with always-visible unit suffix or unit switcher.
 * 16px input font size prevents iOS Safari zoom and maintains >= 44px touch targets.
 */
export function InstrumentNumberField({
  id,
  label,
  value,
  onChange,
  unitLabel,
  unitSlot,
  placeholder = "0",
  hint,
  error,
  className,
}: InstrumentNumberFieldProps) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-baseline justify-between gap-2">
        <label
          htmlFor={id}
          className="text-[13.5px] font-medium text-ink"
        >
          {label}
        </label>
        {hint ? (
          <span id={hintId} className="text-[12px] text-eyebrow">
            {hint}
          </span>
        ) : null}
      </div>

      <div
        className={cn(
          "flex h-11 w-full items-stretch overflow-hidden rounded-xl border bg-card transition-colors",
          error
            ? "border-status-restricted-fg/70 focus-within:border-status-restricted-fg focus-within:ring-2 focus-within:ring-status-restricted-fg/20"
            : "border-input focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20",
        )}
      >
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          spellCheck={false}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          className="min-w-0 flex-1 bg-transparent px-3.5 font-mono text-[16px] font-medium text-ink tabular-nums placeholder:text-eyebrow/50 focus:outline-none"
        />

        {unitSlot ? (
          <div className="flex shrink-0 items-center border-l border-border-subtle bg-paper-2">
            {unitSlot}
          </div>
        ) : unitLabel ? (
          <span
            aria-hidden="true"
            className="flex shrink-0 items-center border-l border-border-subtle bg-paper-2 px-3 font-mono text-[13px] font-medium text-eyebrow"
          >
            {unitLabel}
          </span>
        ) : null}
      </div>

      {error ? (
        <p
          id={errorId}
          role="alert"
          className="flex items-start gap-1.5 text-[13px] leading-[1.4] text-status-restricted-fg"
        >
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  sublabel?: string;
}

export interface SegmentedControlProps<T extends string> {
  label: string;
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  size?: "sm" | "md";
  className?: string;
}

export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  size = "md",
  className,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        "inline-grid w-full gap-1 rounded-xl border border-border bg-paper-2 p-1",
        options.length === 2 && "grid-cols-2",
        options.length === 3 && "grid-cols-3",
        options.length === 4 && "grid-cols-2 sm:grid-cols-4",
        className,
      )}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={cn(
              "flex flex-col items-center justify-center rounded-lg font-medium transition-colors cursor-pointer",
              size === "sm" ? "min-h-8 px-2.5 py-1 text-[13px]" : "min-h-10 px-3 py-1.5 text-[13.5px]",
              active
                ? "bg-primary text-white shadow-xs"
                : "text-ink-2 hover:bg-card hover:text-ink",
            )}
          >
            <span className="font-mono leading-tight">{option.label}</span>
            {option.sublabel ? (
              <span
                className={cn(
                  "text-[11px] font-normal leading-tight",
                  active ? "text-white/85" : "text-eyebrow",
                )}
              >
                {option.sublabel}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

export interface InlineUnitSelectorProps<T extends string> {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

/** Compact inline unit toggle pinned inside the right side of an InstrumentNumberField. */
export function InlineUnitSelector<T extends string>({
  label,
  options,
  value,
  onChange,
}: InlineUnitSelectorProps<T>) {
  return (
    <div role="group" aria-label={label} className="flex h-full items-stretch p-1 gap-0.5">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={cn(
              "rounded-md px-2.5 font-mono text-[12.5px] font-medium transition-colors cursor-pointer",
              active
                ? "bg-primary text-white"
                : "text-ink-2 hover:bg-card hover:text-ink",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export interface CalcWarningListProps {
  warnings: readonly CalcWarning[];
  splitDraws?: SplitDraws | null;
  roundedOptions?: { half: RoundedDrawOption; whole: RoundedDrawOption } | null;
  basis?: Basis;
  compact?: boolean;
}

export function CalcWarningList({
  warnings,
  splitDraws,
  roundedOptions,
  basis = "mass",
  compact = false,
}: CalcWarningListProps) {
  if (warnings.length === 0) return null;
  const basisUnit = basis === "iu" ? "IU" : "mcg";

  return (
    <div className="space-y-2.5" aria-live="polite">
      {warnings.map((warning) => {
        const isSevere =
          warning.code === "over-capacity" ||
          warning.code === "dose-exceeds-vial";
        const isCaution = warning.code === "low-volume";

        const toneClass = isSevere
          ? "border-status-restricted-border bg-status-restricted-bg text-status-restricted-fg"
          : isCaution
            ? "border-status-research-border bg-status-research-bg text-status-research-fg"
            : "border-border bg-paper-2 text-ink-2";

        return (
          <div
            key={warning.code}
            role={isSevere || isCaution ? "alert" : "status"}
            data-calc-warning={warning.code}
            className={cn(
              "rounded-xl border px-3.5 py-2.5 text-[13.5px] leading-[1.5]",
              toneClass,
            )}
          >
            <div className="flex items-start gap-2">
              {isSevere || isCaution ? (
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
              ) : (
                <Info
                  className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
              )}
              <div className="min-w-0 flex-1 space-y-2">
                <p>{warning.message}</p>

                {warning.code === "over-capacity" && splitDraws && !compact ? (
                  <p className="font-mono text-[12.5px] font-medium tabular-nums">
                    Split draw option: {splitDraws.count} separate draws of{" "}
                    {formatCalcNumber(splitDraws.unitsPerDraw, 2)} units each.
                  </p>
                ) : null}

                {warning.code === "non-integer-units" &&
                roundedOptions &&
                !compact ? (
                  <div className="grid grid-cols-1 gap-1.5 pt-0.5 sm:grid-cols-2">
                    <div className="rounded-lg border border-border-subtle bg-card px-2.5 py-1.5 font-mono text-[12px] text-ink">
                      <span className="text-eyebrow">Nearest half: </span>
                      <span className="font-medium">
                        {formatCalcNumber(roundedOptions.half.units, 1)} u
                      </span>{" "}
                      → {formatCalcNumber(roundedOptions.half.delivered, 2)}{" "}
                      {basisUnit} (
                      {roundedOptions.half.percentDifference > 0 ? "+" : ""}
                      {roundedOptions.half.percentDifference}%)
                    </div>
                    <div className="rounded-lg border border-border-subtle bg-card px-2.5 py-1.5 font-mono text-[12px] text-ink">
                      <span className="text-eyebrow">Nearest whole: </span>
                      <span className="font-medium">
                        {formatCalcNumber(roundedOptions.whole.units, 0)} u
                      </span>{" "}
                      → {formatCalcNumber(roundedOptions.whole.delivered, 2)}{" "}
                      {basisUnit} (
                      {roundedOptions.whole.percentDifference > 0 ? "+" : ""}
                      {roundedOptions.whole.percentDifference}%)
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  if (typeof document === "undefined") return false;
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export interface CalcActionBarProps {
  getCopyText: () => string | null;
  /** Leave out (with `showLink={false}`) for tools that keep nothing in the URL. */
  getShareUrl?: () => string;
  onReset: () => void;
  disableCopy?: boolean;
  /** Show the "Copy link" button. Defaults to true. */
  showLink?: boolean;
}

export function CalcActionBar({
  getCopyText,
  getShareUrl = () => "",
  onReset,
  disableCopy = false,
  showLink = true,
}: CalcActionBarProps) {
  const [copiedState, setCopiedState] = useState<"idle" | "result" | "link">(
    "idle",
  );

  async function handleCopyResult() {
    const text = getCopyText();
    if (!text) return;
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedState("result");
      window.setTimeout(() => setCopiedState("idle"), 2000);
    }
  }

  async function handleCopyLink() {
    const url = getShareUrl();
    const ok = await copyTextToClipboard(url);
    if (ok) {
      setCopiedState("link");
      window.setTimeout(() => setCopiedState("idle"), 2000);
    }
  }

  function handlePrint() {
    if (typeof window !== "undefined") {
      window.print();
    }
  }

  return (
    <div className="print-hide flex flex-wrap items-center gap-2 pt-1">
      <button
        type="button"
        onClick={handleCopyResult}
        disabled={disableCopy}
        className="btn btn-primary btn-sm disabled:cursor-not-allowed disabled:opacity-50"
      >
        {copiedState === "result" ? (
          <>
            <Check className="h-4 w-4" aria-hidden="true" />
            Result copied
          </>
        ) : (
          <>
            <Copy className="h-4 w-4" aria-hidden="true" />
            Copy result
          </>
        )}
      </button>

      {showLink ? (
        <button
          type="button"
          onClick={handleCopyLink}
          className="btn btn-light btn-sm"
        >
          {copiedState === "link" ? (
            <>
              <Check className="h-4 w-4 text-teal-text" aria-hidden="true" />
              Link copied
            </>
          ) : (
            <>
              <Link2 className="h-4 w-4" aria-hidden="true" />
              Copy link
            </>
          )}
        </button>
      ) : null}

      <button
        type="button"
        onClick={handlePrint}
        className="btn btn-light btn-sm"
      >
        <Printer className="h-4 w-4" aria-hidden="true" />
        Print card
      </button>

      <button
        type="button"
        onClick={onReset}
        className="inline-flex h-[38px] items-center gap-1.5 rounded-full px-3 text-[13.5px] font-medium text-eyebrow transition-colors hover:bg-muted hover:text-ink cursor-pointer"
      >
        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
        Reset
      </button>

      <span className="sr-only" aria-live="polite">
        {copiedState === "result"
          ? "Calculation result copied to clipboard."
          : copiedState === "link"
            ? "Shareable URL copied to clipboard."
            : ""}
      </span>
    </div>
  );
}

export function PrintCardHeader({
  toolTitle,
  subtitle,
}: {
  toolTitle: string;
  subtitle: string;
}) {
  return (
    <div className="print-only mb-4 border-b border-border pb-3">
      <p className="font-mono text-[10pt] uppercase tracking-[0.12em] text-eyebrow">
        My Peptide Guide · Reference card
      </p>
      <p className="mt-1 font-serif text-[16pt] text-ink">{toolTitle}</p>
      <p className="mt-0.5 text-[9.5pt] text-body">{subtitle}</p>
    </div>
  );
}

export function PrintCardFooter() {
  return (
    <p className="print-only mt-4 border-t border-border pt-2.5 text-[9pt] text-eyebrow">
      Maths, not prescriptions. Educational reference only — not medical advice
      or a personal dosing plan. Verify concentrations and markings with a
      licensed pharmacist or clinician.
    </p>
  );
}

export function BrowserPrivacyLine({ className }: { className?: string }) {
  return (
    <p
      className={cn(
        "print-hide flex items-start gap-2 text-[13px] leading-[1.5] text-eyebrow",
        className,
      )}
    >
      <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
      <span>
        Runs locally in your browser. Nothing you enter is stored or sent.
        Maths, not prescriptions: check every figure with a licensed pharmacist
        or clinician.
      </span>
    </p>
  );
}
