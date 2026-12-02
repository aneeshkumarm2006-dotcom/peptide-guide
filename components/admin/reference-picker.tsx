"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Search, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ReferenceOption } from "@/lib/admin/queries";
import { LEGAL_STATUS_PRIORITY } from "@/lib/schemas/common";
import { cn } from "@/lib/utils";

function filterOptions(
  options: readonly ReferenceOption[],
  query: string,
  excludeIds: ReadonlySet<string>,
): ReferenceOption[] {
  const normalized = query.trim().toLowerCase();
  return options.filter((opt) => {
    if (excludeIds.has(opt.id)) return false;
    if (!normalized) return true;
    return (
      opt.label.toLowerCase().includes(normalized) ||
      (opt.sublabel?.toLowerCase().includes(normalized) ?? false) ||
      (opt.badge?.toLowerCase().includes(normalized) ?? false)
    );
  });
}

export interface SingleReferencePickerProps {
  id?: string;
  value: string | null;
  onChange: (nextValue: string | null) => void;
  options: readonly ReferenceOption[];
  placeholder?: string;
  emptyLabel?: string;
  allowClear?: boolean;
  excludeId?: string;
}

/**
 * Searchable single-reference picker backed by preloaded catalog options.
 */
export function SingleReferencePicker({
  id,
  value,
  onChange,
  options,
  placeholder = "Search and select...",
  emptyLabel = "None linked",
  allowClear = true,
  excludeId,
}: SingleReferencePickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const selected = useMemo(
    () => options.find((o) => o.id === value) ?? null,
    [options, value],
  );

  const excludeSet = useMemo(() => {
    const set = new Set<string>();
    if (excludeId) set.add(excludeId);
    return set;
  }, [excludeId]);

  const filtered = useMemo(
    () => filterOptions(options, query, excludeSet).slice(0, 40),
    [options, query, excludeSet],
  );

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1.5">
        <button
          id={id}
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          className={cn(
            "flex h-9 min-w-0 flex-1 items-center justify-between gap-2 rounded-lg border border-input bg-card px-3 text-left text-[14px] transition-colors hover:border-[#C5D1D6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer",
            selected ? "text-ink" : "text-eyebrow",
          )}
        >
          <span className="truncate">
            {selected ? selected.label : emptyLabel}
          </span>
          {selected?.badge ? (
            <Badge variant="neutral" className="shrink-0">
              {selected.badge}
            </Badge>
          ) : null}
        </button>

        {allowClear && selected ? (
          <Button
            type="button"
            variant="light"
            shape="compact"
            size="icon-sm"
            onClick={() => {
              onChange(null);
              setOpen(false);
            }}
            aria-label={`Clear ${selected.label}`}
            title="Clear selection"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        ) : null}
      </div>

      {open ? (
        <div className="rounded-lg border border-border bg-card p-2 shadow-sm space-y-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-eyebrow"
              aria-hidden="true"
            />
            <Input
              type="search"
              compact
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={placeholder}
              className="pl-8"
              autoFocus
            />
          </div>

          <div className="max-h-52 overflow-y-auto divide-y divide-border-subtle rounded-md border border-border-subtle">
            {filtered.length > 0 ? (
              filtered.map((opt) => {
                const isSelected = opt.id === value;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onChange(opt.id);
                      setOpen(false);
                      setQuery("");
                    }}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 px-2.5 py-2 text-left text-[13.5px] transition-colors hover:bg-paper-2 cursor-pointer",
                      isSelected && "bg-sidebar-accent text-primary font-medium",
                    )}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-ink">{opt.label}</p>
                      {opt.sublabel ? (
                        <p className="truncate font-mono text-[11px] text-eyebrow">
                          {opt.sublabel}
                        </p>
                      ) : null}
                    </div>
                    {opt.badge ? (
                      <Badge variant="neutral" className="shrink-0">
                        {opt.badge}
                      </Badge>
                    ) : null}
                  </button>
                );
              })
            ) : (
              <p className="px-3 py-3 text-[13px] text-eyebrow">
                No matching records found.
              </p>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export interface MultiReferencePickerProps {
  id?: string;
  values: string[];
  onChange: (nextValues: string[]) => void;
  options: readonly ReferenceOption[];
  placeholder?: string;
  emptyLabel?: string;
  excludeId?: string;
  /** When true (e.g. Goal peptides), offers an approved-first sort helper. */
  showApprovedFirstSort?: boolean;
}

/**
 * Searchable multi-reference picker with add, remove, and reorder controls.
 */
export function MultiReferencePicker({
  id,
  values,
  onChange,
  options,
  placeholder = "Search to add...",
  emptyLabel = "No items linked yet.",
  excludeId,
  showApprovedFirstSort = false,
}: MultiReferencePickerProps) {
  const [query, setQuery] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);

  const optionMap = useMemo(
    () => new Map(options.map((opt) => [opt.id, opt])),
    [options],
  );

  const excludeSet = useMemo(() => {
    const set = new Set<string>(values);
    if (excludeId) set.add(excludeId);
    return set;
  }, [values, excludeId]);

  const filtered = useMemo(
    () => filterOptions(options, query, excludeSet).slice(0, 40),
    [options, query, excludeSet],
  );

  const addItem = (itemId: string) => {
    if (values.includes(itemId)) return;
    onChange([...values, itemId]);
    setQuery("");
  };

  const removeItem = (index: number) => {
    onChange(values.filter((_, idx) => idx !== index));
  };

  const moveItem = (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= values.length) return;
    const next = [...values];
    const [moved] = next.splice(fromIndex, 1);
    if (moved !== undefined) {
      next.splice(toIndex, 0, moved);
      onChange(next);
    }
  };

  const sortApprovedFirst = () => {
    const next = [...values].sort((a, b) => {
      const statusA = optionMap.get(a)?.legalStatus;
      const statusB = optionMap.get(b)?.legalStatus;
      const prioA = statusA ? LEGAL_STATUS_PRIORITY[statusA] : 99;
      const prioB = statusB ? LEGAL_STATUS_PRIORITY[statusB] : 99;
      return prioA - prioB;
    });
    onChange(next);
  };

  return (
    <div className="space-y-2.5">
      {/* Selected ordered list */}
      {values.length > 0 ? (
        <ul className="divide-y divide-border-subtle rounded-lg border border-border bg-card">
          {values.map((itemId, index) => {
            const opt = optionMap.get(itemId);
            const label = opt?.label ?? itemId;
            return (
              <li
                key={itemId}
                className="flex items-center justify-between gap-2 px-3 py-2 text-[13.5px]"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span className="w-5 shrink-0 font-mono text-[11px] text-eyebrow">
                    {index + 1}.
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink">{label}</p>
                    {opt?.sublabel ? (
                      <p className="truncate font-mono text-[11px] text-eyebrow">
                        {opt.sublabel}
                      </p>
                    ) : null}
                  </div>
                  {opt?.badge ? (
                    <Badge variant="neutral" className="shrink-0">
                      {opt.badge}
                    </Badge>
                  ) : null}
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    shape="compact"
                    size="icon-sm"
                    disabled={index === 0}
                    onClick={() => moveItem(index, index - 1)}
                    aria-label={`Move ${label} up`}
                    title="Move up"
                    className="h-7 w-7"
                  >
                    <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    shape="compact"
                    size="icon-sm"
                    disabled={index === values.length - 1}
                    onClick={() => moveItem(index, index + 1)}
                    aria-label={`Move ${label} down`}
                    title="Move down"
                    className="h-7 w-7"
                  >
                    <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    shape="compact"
                    size="icon-sm"
                    onClick={() => removeItem(index)}
                    aria-label={`Remove ${label}`}
                    title="Remove"
                    className="h-7 w-7 text-destructive hover:bg-status-restricted-bg"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="rounded-lg border border-dashed border-border bg-paper/50 px-3 py-2.5 text-[13px] text-eyebrow">
          {emptyLabel}
        </p>
      )}

      {/* Search & add drawer */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-eyebrow"
            aria-hidden="true"
          />
          <Input
            id={id}
            type="search"
            compact
            value={query}
            onFocus={() => setPickerOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setPickerOpen(true);
            }}
            placeholder={placeholder}
            className="pl-8"
          />
        </div>

        <Button
          type="button"
          variant="light"
          shape="compact"
          size="compact"
          onClick={() => setPickerOpen((prev) => !prev)}
        >
          {pickerOpen ? "Hide list" : "Browse all"}
        </Button>

        {showApprovedFirstSort && values.length > 1 ? (
          <Button
            type="button"
            variant="light"
            shape="compact"
            size="compact"
            onClick={sortApprovedFirst}
          >
            Sort approved first
          </Button>
        ) : null}
      </div>

      {pickerOpen ? (
        <div className="max-h-52 overflow-y-auto divide-y divide-border-subtle rounded-lg border border-border bg-card shadow-sm">
          {filtered.length > 0 ? (
            filtered.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => addItem(opt.id)}
                className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[13.5px] transition-colors hover:bg-paper-2 cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="truncate text-ink">{opt.label}</p>
                  {opt.sublabel ? (
                    <p className="truncate font-mono text-[11px] text-eyebrow">
                      {opt.sublabel}
                    </p>
                  ) : null}
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5">
                  {opt.badge ? (
                    <Badge variant="neutral">{opt.badge}</Badge>
                  ) : null}
                  <Plus
                    className="h-3.5 w-3.5 text-primary"
                    aria-hidden="true"
                  />
                </span>
              </button>
            ))
          ) : (
            <p className="px-3 py-3 text-[13px] text-eyebrow">
              No additional matching records available.
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}
