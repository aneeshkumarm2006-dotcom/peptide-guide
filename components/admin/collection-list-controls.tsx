"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { AdminListSort } from "@/lib/admin/queries";

export interface FilterOption {
  value: string;
  label: string;
}

export interface CollectionListControlsProps {
  basePath: string;
  initialQ: string;
  initialStatus: string;
  initialType: string;
  initialSort: AdminListSort;
  statusOptions?: readonly FilterOption[];
  typeOptions?: readonly FilterOption[];
  typeLabel?: string;
}

/**
 * URL-driven search, status filter, optional type filter, and sort controls
 * shared across all 13 admin collection list screens.
 */
export function CollectionListControls({
  basePath,
  initialQ,
  initialStatus,
  initialType,
  initialSort,
  statusOptions,
  typeOptions,
  typeLabel = "Type",
}: CollectionListControlsProps) {
  const router = useRouter();
  const [q, setQ] = useState(initialQ);

  const navigateWith = (patch: {
    q?: string;
    status?: string;
    type?: string;
    sort?: string;
  }) => {
    const nextQ = patch.q !== undefined ? patch.q : q;
    const nextStatus = patch.status !== undefined ? patch.status : initialStatus;
    const nextType = patch.type !== undefined ? patch.type : initialType;
    const nextSort = patch.sort !== undefined ? patch.sort : initialSort;

    const params = new URLSearchParams();
    if (nextQ.trim()) params.set("q", nextQ.trim());
    if (nextStatus && nextStatus !== "all") params.set("status", nextStatus);
    if (nextType && nextType !== "all") params.set("type", nextType);
    if (nextSort && nextSort !== "updated_desc") params.set("sort", nextSort);

    const qs = params.toString();
    router.push(qs ? `${basePath}?${qs}` : basePath);
  };

  const hasFilters = Boolean(
    initialQ ||
      initialStatus ||
      initialType ||
      initialSort !== "updated_desc",
  );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        navigateWith({ q });
      }}
      className="flex flex-wrap items-center gap-2.5 rounded-lg border border-border bg-card p-3"
    >
      <div className="relative min-w-[200px] flex-1">
        <Search
          className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-eyebrow"
          aria-hidden="true"
        />
        <Input
          type="search"
          compact
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search records..."
          aria-label="Search records"
          className="pl-8"
        />
      </div>

      {statusOptions && statusOptions.length > 0 ? (
        <select
          aria-label="Filter by status"
          value={initialStatus || "all"}
          onChange={(e) => navigateWith({ status: e.target.value })}
          className="h-9 rounded-lg border border-input bg-card px-2.5 text-[13.5px] text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <option value="all">All statuses</option>
          {statusOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      ) : null}

      {typeOptions && typeOptions.length > 0 ? (
        <select
          aria-label={`Filter by ${typeLabel.toLowerCase()}`}
          value={initialType || "all"}
          onChange={(e) => navigateWith({ type: e.target.value })}
          className="h-9 rounded-lg border border-input bg-card px-2.5 text-[13.5px] text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <option value="all">All {typeLabel.toLowerCase()}s</option>
          {typeOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      ) : null}

      <select
        aria-label="Sort order"
        value={initialSort}
        onChange={(e) => navigateWith({ sort: e.target.value })}
        className="h-9 rounded-lg border border-input bg-card px-2.5 text-[13.5px] text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <option value="updated_desc">Updated (newest)</option>
        <option value="updated_asc">Updated (oldest)</option>
        <option value="title_asc">Title (A–Z)</option>
      </select>

      <Button type="submit" variant="primary" shape="compact" size="compact">
        Filter
      </Button>

      {hasFilters ? (
        <Button
          type="button"
          variant="ghost"
          shape="compact"
          size="compact"
          onClick={() => {
            setQ("");
            router.push(basePath);
          }}
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Reset</span>
        </Button>
      ) : null}
    </form>
  );
}
