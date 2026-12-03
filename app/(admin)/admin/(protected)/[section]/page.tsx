import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Download, Plus } from "lucide-react";
import {
  CollectionListControls,
  type FilterOption,
} from "@/components/admin/collection-list-controls";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireAdminPage } from "@/lib/admin/auth";
import {
  listAdminCollection,
  normalizeListSort,
  normalizePageNumber,
} from "@/lib/admin/queries";
import {
  getAdminSectionByKey,
  type AdminSectionKey,
} from "@/lib/admin/sections";
import { formatDisplayDate } from "@/lib/data/formatters";

export const instant = false;

interface AdminSectionPageProps {
  params: Promise<{ section: string }>;
  searchParams: Promise<{
    q?: string;
    status?: string;
    type?: string;
    sort?: string;
    page?: string;
  }>;
}

const CONTENT_STATUS_OPTIONS: readonly FilterOption[] = [
  { value: "published", label: "Published" },
  { value: "draft", label: "Draft" },
];

const MESSAGE_STATUS_OPTIONS: readonly FilterOption[] = [
  { value: "new", label: "New" },
  { value: "read", label: "Read" },
  { value: "resolved", label: "Resolved" },
];

const SUBSCRIBER_STATUS_OPTIONS: readonly FilterOption[] = [
  { value: "confirmed", label: "Confirmed" },
  { value: "pending", label: "Pending" },
  { value: "unsubscribed", label: "Unsubscribed" },
];

function getSectionFilters(section: AdminSectionKey): {
  statusOptions?: readonly FilterOption[];
  typeOptions?: readonly FilterOption[];
  typeLabel?: string;
  showReviewedColumn: boolean;
} {
  switch (section) {
    case "peptides":
    case "blends":
    case "goals":
    case "comparisons":
    case "glossary":
      return { statusOptions: CONTENT_STATUS_OPTIONS, showReviewedColumn: true };
    case "posts":
      return {
        statusOptions: CONTENT_STATUS_OPTIONS,
        typeOptions: [
          { value: "guide", label: "Guide" },
          { value: "news", label: "News" },
        ],
        typeLabel: "Post type",
        showReviewedColumn: true,
      };
    case "pages":
      return {
        statusOptions: CONTENT_STATUS_OPTIONS,
        typeOptions: [
          { value: "trust", label: "Trust" },
          { value: "legal", label: "Legal" },
          { value: "utility", label: "Utility" },
        ],
        typeLabel: "Category",
        showReviewedColumn: false,
      };
    case "regulatory":
      return {
        statusOptions: CONTENT_STATUS_OPTIONS,
        typeOptions: [
          { value: "approved", label: "Approved" },
          { value: "compoundable", label: "Compoundable" },
          { value: "research-only", label: "Research only" },
          { value: "restricted", label: "Restricted" },
        ],
        typeLabel: "Legal status",
        showReviewedColumn: false,
      };
    case "people":
      return {
        statusOptions: CONTENT_STATUS_OPTIONS,
        typeOptions: [
          { value: "author", label: "Author" },
          { value: "reviewer", label: "Reviewer" },
          { value: "both", label: "Both" },
        ],
        typeLabel: "Role",
        showReviewedColumn: false,
      };
    case "corrections":
      return { statusOptions: CONTENT_STATUS_OPTIONS, showReviewedColumn: false };
    case "studies":
      return {
        typeOptions: [
          { value: "RCT", label: "RCT" },
          { value: "Observational", label: "Observational" },
          { value: "Animal", label: "Animal" },
          { value: "In vitro", label: "In vitro" },
        ],
        typeLabel: "Study design",
        showReviewedColumn: false,
      };
    case "messages":
      return {
        statusOptions: MESSAGE_STATUS_OPTIONS,
        typeOptions: [
          { value: "contact", label: "Contact" },
          { value: "error-report", label: "Error report" },
        ],
        typeLabel: "Kind",
        showReviewedColumn: false,
      };
    case "subscribers":
      return {
        statusOptions: SUBSCRIBER_STATUS_OPTIONS,
        showReviewedColumn: false,
      };
    case "redirects":
      return { showReviewedColumn: false };
  }
}

function statusBadgeVariant(
  status: string,
): "approved" | "neutral" | "primary" | "warning" | "destructive" {
  switch (status) {
    case "published":
    case "confirmed":
    case "resolved":
      return "approved";
    case "new":
      return "primary";
    case "pending":
      return "warning";
    case "unsubscribed":
      return "destructive";
    default:
      return "neutral";
  }
}

export async function generateMetadata({
  params,
}: AdminSectionPageProps): Promise<Metadata> {
  const { section } = await params;
  const meta = getAdminSectionByKey(section);
  return {
    title: meta ? meta.label : "Not found",
    robots: {
      index: false,
      follow: false,
    },
  };
}

export default async function AdminSectionListPage({
  params,
  searchParams,
}: AdminSectionPageProps) {
  await connection();
  await requireAdminPage();

  const { section } = await params;
  const meta = getAdminSectionByKey(section);
  if (!meta) {
    notFound();
  }

  const query = await searchParams;
  const q = query.q?.trim() ?? "";
  const status = query.status?.trim() ?? "";
  const type = query.type?.trim() ?? "";
  const sort = normalizeListSort(query.sort);
  const page = normalizePageNumber(query.page);

  const result = await listAdminCollection(meta.key, {
    q,
    status,
    type,
    sort,
    page,
  });

  const filters = getSectionFilters(meta.key);

  const buildPageHref = (targetPage: number): string => {
    const sp = new URLSearchParams();
    if (q) sp.set("q", q);
    if (status) sp.set("status", status);
    if (type) sp.set("type", type);
    if (sort !== "updated_desc") sp.set("sort", sort);
    if (targetPage > 1) sp.set("page", String(targetPage));
    const qs = sp.toString();
    return qs ? `${meta.href}?${qs}` : meta.href;
  };

  const csvExportHref = (() => {
    const sp = new URLSearchParams();
    if (q) sp.set("q", q);
    if (status) sp.set("status", status);
    const qs = sp.toString();
    return qs
      ? `/api/admin/subscribers/export?${qs}`
      : "/api/admin/subscribers/export";
  })();

  const startIdx =
    result.total === 0 ? 0 : (result.page - 1) * result.pageSize + 1;
  const endIdx = Math.min(result.total, result.page * result.pageSize);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <h1 className="font-sans text-[22px] font-semibold tracking-[-0.02em] text-ink">
              {meta.label}
            </h1>
            <Badge variant="neutral" data-testid="collection-total-badge">
              {result.total} {result.total === 1 ? "record" : "records"}
            </Badge>
          </div>
          <p className="mt-0.5 text-[13.5px] text-eyebrow">
            {meta.description}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {meta.key === "subscribers" ? (
            <Button
              asChild
              variant="light"
              shape="compact"
              size="compact"
            >
              <a
                href={csvExportHref}
                download
                data-testid="subscribers-csv-export"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Export CSV</span>
              </a>
            </Button>
          ) : null}

          <Button asChild variant="primary" shape="compact" size="compact">
            <Link
              href={`${meta.href}/new`}
              prefetch={false}
              data-testid="new-record-button"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>New {meta.singular.toLowerCase()}</span>
            </Link>
          </Button>
        </div>
      </div>

      <CollectionListControls
        basePath={meta.href}
        initialQ={q}
        initialStatus={status}
        initialType={type}
        initialSort={sort}
        statusOptions={filters.statusOptions}
        typeOptions={filters.typeOptions}
        typeLabel={filters.typeLabel}
      />

      <Card>
        <CardContent className="p-0">
          {result.items.length > 0 ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="px-3.5 py-2.5">Record</TableHead>
                    {filters.statusOptions ? (
                      <TableHead className="px-3.5 py-2.5">Status</TableHead>
                    ) : null}
                    <TableHead className="px-3.5 py-2.5">Details</TableHead>
                    {filters.showReviewedColumn ? (
                      <TableHead className="px-3.5 py-2.5 whitespace-nowrap">
                        Reviewed
                      </TableHead>
                    ) : null}
                    <TableHead className="px-3.5 py-2.5 whitespace-nowrap">
                      Updated
                    </TableHead>
                    <TableHead className="px-3.5 py-2.5 text-right">
                      Action
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {result.items.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell className="px-3.5 py-2.5 max-w-[340px]">
                        <Link
                          href={row.editHref}
                          prefetch={false}
                          className="font-medium text-ink hover:text-primary hover:underline block truncate"
                        >
                          {row.title}
                        </Link>
                        {row.subtitle ? (
                          <p className="truncate font-mono text-[11.5px] text-eyebrow">
                            {row.subtitle}
                          </p>
                        ) : null}
                      </TableCell>

                      {filters.statusOptions ? (
                        <TableCell className="px-3.5 py-2.5">
                          {row.status ? (
                            <Badge variant={statusBadgeVariant(row.status)}>
                              {row.status}
                            </Badge>
                          ) : (
                            "—"
                          )}
                        </TableCell>
                      ) : null}

                      <TableCell className="px-3.5 py-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {row.badges?.map((b, idx) => (
                            <Badge key={idx} variant={b.variant}>
                              {b.label}
                            </Badge>
                          ))}
                          {row.meta ? (
                            <span className="text-[12.5px] text-eyebrow">
                              {row.meta}
                            </span>
                          ) : null}
                        </div>
                      </TableCell>

                      {filters.showReviewedColumn ? (
                        <TableCell className="px-3.5 py-2.5 font-mono text-[12px] text-eyebrow whitespace-nowrap">
                          {row.reviewedAt
                            ? formatDisplayDate(row.reviewedAt)
                            : "Never"}
                        </TableCell>
                      ) : null}

                      <TableCell className="px-3.5 py-2.5 font-mono text-[12px] text-eyebrow whitespace-nowrap">
                        {formatDisplayDate(row.updatedAt) ?? "—"}
                      </TableCell>

                      <TableCell className="px-3.5 py-2.5 text-right whitespace-nowrap">
                        <Link
                          href={row.editHref}
                          prefetch={false}
                          className="text-[13px] font-medium text-primary hover:underline"
                        >
                          Edit
                        </Link>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="px-4 py-8 text-center space-y-2">
              <p className="text-[14px] text-ink">
                No {meta.label.toLowerCase()} matched your filter.
              </p>
              <p className="text-[13px] text-eyebrow">
                Try clearing search filters or create a new{" "}
                {meta.singular.toLowerCase()}.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Pagination */}
      {result.total > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-eyebrow">
          <p className="font-mono text-[12px]">
            Showing {startIdx}–{endIdx} of {result.total} · Page {result.page}{" "}
            of {result.totalPages}
          </p>
          <div className="flex items-center gap-2">
            {result.page > 1 ? (
              <Button asChild variant="light" shape="compact" size="compact">
                <Link href={buildPageHref(result.page - 1)} prefetch={false}>
                  Previous
                </Link>
              </Button>
            ) : (
              <Button
                type="button"
                variant="light"
                shape="compact"
                size="compact"
                disabled
              >
                Previous
              </Button>
            )}

            {result.page < result.totalPages ? (
              <Button asChild variant="light" shape="compact" size="compact">
                <Link href={buildPageHref(result.page + 1)} prefetch={false}>
                  Next
                </Link>
              </Button>
            ) : (
              <Button
                type="button"
                variant="light"
                shape="compact"
                size="compact"
                disabled
              >
                Next
              </Button>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
