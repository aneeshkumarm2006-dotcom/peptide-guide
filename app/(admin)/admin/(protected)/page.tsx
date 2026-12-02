import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireAdminPage } from "@/lib/admin/auth";
import { getAdminDashboardData } from "@/lib/admin/dashboard";
import type { ReviewDueItem } from "@/lib/admin/review-schedule";
import { formatDisplayDate } from "@/lib/data/formatters";
import type { MessageStatus } from "@/lib/schemas/common";

export const instant = false;

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Overview of collections, drafts, review schedule, and messages.",
  robots: {
    index: false,
    follow: false,
  },
};

function reviewBadgeVariant(
  state: ReviewDueItem["state"],
): "destructive" | "warning" | "compoundable" {
  switch (state) {
    case "overdue":
      return "destructive";
    case "never-reviewed":
      return "warning";
    case "due-soon":
      return "compoundable";
  }
}

function messageStatusVariant(
  status: MessageStatus,
): "primary" | "neutral" | "approved" {
  switch (status) {
    case "new":
      return "primary";
    case "read":
      return "neutral";
    case "resolved":
      return "approved";
  }
}

export default async function AdminDashboardPage() {
  await connection();
  await requireAdminPage();

  const data = await getAdminDashboardData();
  const generatedLabel = formatDisplayDate(data.generatedAt) ?? "Today";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-3">
        <div>
          <h1 className="font-sans text-[22px] font-semibold tracking-[-0.02em] text-ink">
            Dashboard
          </h1>
          <p className="mt-0.5 text-[13.5px] text-eyebrow">
            Live database totals, unpublished drafts, 6-month re-review queue,
            and incoming messages.
          </p>
        </div>
        <p className="font-mono text-[11.5px] text-eyebrow">
          Computed {generatedLabel}
        </p>
      </div>

      {/* Top KPI summary */}
      <section aria-label="Summary totals">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-lg border border-border bg-card px-4 py-3">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-eyebrow">
              Total records
            </p>
            <p
              className="mt-1 font-mono text-[26px] font-medium leading-none tabular-nums text-ink"
              data-testid="stat-total-documents"
            >
              {data.totals.documents}
            </p>
            <p className="mt-1.5 text-[12px] text-eyebrow">
              Across {data.collectionCounts.length} collections
            </p>
          </div>

          <div className="rounded-lg border border-border bg-card px-4 py-3">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-eyebrow">
              Drafts
            </p>
            <p
              className="mt-1 font-mono text-[26px] font-medium leading-none tabular-nums text-ink"
              data-testid="stat-drafts"
            >
              {data.totals.drafts}
            </p>
            <p className="mt-1.5 text-[12px] text-eyebrow">
              Unpublished items
            </p>
          </div>

          <div className="rounded-lg border border-border bg-card px-4 py-3">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-eyebrow">
              Due for re-review
            </p>
            <p
              className="mt-1 font-mono text-[26px] font-medium leading-none tabular-nums text-ink"
              data-testid="stat-due-review"
            >
              {data.totals.dueForReview}
            </p>
            <p className="mt-1.5 font-mono text-[11.5px] text-eyebrow">
              {data.totals.overdueReviews} overdue ·{" "}
              {data.totals.neverReviewed} never reviewed
            </p>
          </div>

          <div className="rounded-lg border border-border bg-card px-4 py-3">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-eyebrow">
              Unread messages
            </p>
            <p
              className="mt-1 font-mono text-[26px] font-medium leading-none tabular-nums text-ink"
              data-testid="stat-unread-messages"
            >
              {data.totals.unreadMessages}
            </p>
            <p className="mt-1.5 text-[12px] text-eyebrow">
              Contact &amp; error reports
            </p>
          </div>
        </div>
      </section>

      {/* Collection counts */}
      <section aria-labelledby="collections-heading">
        <Card>
          <CardHeader>
            <div>
              <CardTitle id="collections-heading">
                Counts per collection
              </CardTitle>
              <CardDescription>
                Every count is queried directly from MongoDB.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="p-0 overflow-hidden rounded-b-lg">
            <div className="grid grid-cols-2 gap-px bg-border-subtle sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {data.collectionCounts.map((item) => (
                <Link
                  key={item.key}
                  href={item.href}
                  prefetch={false}
                  className="group flex flex-col justify-between gap-2 bg-card p-3.5 transition-colors hover:bg-paper-2"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[13.5px] font-medium text-ink group-hover:text-primary">
                      {item.label}
                    </span>
                    <span
                      className="font-mono text-[18px] font-medium tabular-nums text-ink"
                      data-testid={`collection-count-${item.key}`}
                    >
                      {item.total}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-eyebrow">
                    {item.detail}
                  </span>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Pages due for re-review in next 30 days (6-month cycle) */}
      <section aria-labelledby="rereview-heading">
        <Card>
          <CardHeader>
            <div className="min-w-0">
              <CardTitle id="rereview-heading">
                Pages due for re-review (next 30 days)
              </CardTitle>
              <CardDescription>
                6-month medical review cycle from lastReviewed. Published pages
                without a review date are flagged as never reviewed.
              </CardDescription>
            </div>
            <Badge variant="neutral" className="shrink-0">
              {data.pagesDueForReview.length}
            </Badge>
          </CardHeader>
          <CardContent className="p-0">
            {data.pagesDueForReview.length > 0 ? (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="px-3.5 py-2.5">Page</TableHead>
                      <TableHead className="px-3.5 py-2.5">
                        Collection
                      </TableHead>
                      <TableHead className="px-3.5 py-2.5">
                        Last reviewed
                      </TableHead>
                      <TableHead className="px-3.5 py-2.5">Due date</TableHead>
                      <TableHead className="px-3.5 py-2.5">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.pagesDueForReview.map((item) => (
                      <TableRow key={`${item.collection}-${item.id}`}>
                        <TableCell className="px-3.5 py-2.5">
                          <Link
                            href={item.href}
                            prefetch={false}
                            className="font-medium text-ink hover:text-primary hover:underline"
                          >
                            {item.title}
                          </Link>
                          <p className="font-mono text-[11.5px] text-eyebrow">
                            /{item.slug}
                          </p>
                        </TableCell>
                        <TableCell className="px-3.5 py-2.5 text-[13.5px]">
                          {item.collectionLabel}
                        </TableCell>
                        <TableCell className="px-3.5 py-2.5 font-mono text-[12.5px] text-eyebrow whitespace-nowrap">
                          {item.lastReviewed
                            ? formatDisplayDate(item.lastReviewed)
                            : "Never reviewed"}
                        </TableCell>
                        <TableCell className="px-3.5 py-2.5 font-mono text-[12.5px] text-eyebrow whitespace-nowrap">
                          {item.dueDate
                            ? formatDisplayDate(item.dueDate)
                            : "—"}
                        </TableCell>
                        <TableCell className="px-3.5 py-2.5">
                          <Badge variant={reviewBadgeVariant(item.state)}>
                            {item.statusLabel}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <p className="px-4 py-6 text-[13.5px] text-eyebrow">
                No published pages are due for re-review within the next 30
                days.
              </p>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Drafts + Newest messages */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <section aria-labelledby="drafts-heading" className="min-w-0">
          <Card>
            <CardHeader>
              <div className="min-w-0">
                <CardTitle id="drafts-heading">Drafts</CardTitle>
                <CardDescription>
                  Unpublished documents across content collections.
                </CardDescription>
              </div>
              <Badge variant="neutral" className="shrink-0">
                {data.totals.drafts}
              </Badge>
            </CardHeader>
            <CardContent className="p-0">
              {data.drafts.length > 0 ? (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="px-3.5 py-2.5">Title</TableHead>
                        <TableHead className="px-3.5 py-2.5">Type</TableHead>
                        <TableHead className="px-3.5 py-2.5">Updated</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.drafts.map((draft) => (
                        <TableRow key={`${draft.collection}-${draft.id}`}>
                          <TableCell className="px-3.5 py-2.5">
                            <Link
                              href={draft.href}
                              prefetch={false}
                              className="font-medium text-ink hover:text-primary hover:underline"
                            >
                              {draft.title}
                            </Link>
                            <p className="font-mono text-[11.5px] text-eyebrow">
                              /{draft.slug}
                            </p>
                          </TableCell>
                          <TableCell className="px-3.5 py-2.5">
                            <Badge variant="neutral">
                              {draft.collectionLabel}
                            </Badge>
                          </TableCell>
                          <TableCell className="px-3.5 py-2.5 font-mono text-[12px] text-eyebrow whitespace-nowrap">
                            {formatDisplayDate(draft.updatedAt) ?? "—"}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <p className="px-4 py-6 text-[13.5px] text-eyebrow">
                  No drafts waiting to be published.
                </p>
              )}
            </CardContent>
          </Card>
        </section>

        <section aria-labelledby="messages-heading" className="min-w-0">
          <Card>
            <CardHeader>
              <div className="min-w-0">
                <CardTitle id="messages-heading">Newest messages</CardTitle>
                <CardDescription>
                  Latest contact submissions and error reports.
                </CardDescription>
              </div>
              <Badge variant="neutral" className="shrink-0">
                {data.newestMessages.length}
              </Badge>
            </CardHeader>
            <CardContent className="p-0">
              {data.newestMessages.length > 0 ? (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="px-3.5 py-2.5">From</TableHead>
                        <TableHead className="px-3.5 py-2.5">Summary</TableHead>
                        <TableHead className="px-3.5 py-2.5">Status</TableHead>
                        <TableHead className="px-3.5 py-2.5">Date</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.newestMessages.map((msg) => (
                        <TableRow key={msg.id}>
                          <TableCell className="px-3.5 py-2.5">
                            <p className="font-medium text-ink">
                              {msg.name ?? msg.email}
                            </p>
                            {msg.name ? (
                              <p className="font-mono text-[11.5px] text-eyebrow">
                                {msg.email}
                              </p>
                            ) : null}
                          </TableCell>
                          <TableCell className="px-3.5 py-2.5 max-w-[240px]">
                            <p className="truncate font-medium text-ink-2">
                              {msg.subject ??
                                (msg.kind === "error-report"
                                  ? "Error report"
                                  : "Contact message")}
                            </p>
                            <p className="truncate text-[12.5px] text-eyebrow">
                              {msg.bodyPreview}
                            </p>
                          </TableCell>
                          <TableCell className="px-3.5 py-2.5">
                            <Badge variant={messageStatusVariant(msg.status)}>
                              {msg.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="px-3.5 py-2.5 font-mono text-[12px] text-eyebrow whitespace-nowrap">
                            {formatDisplayDate(msg.createdAt) ?? "—"}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <p className="px-4 py-6 text-[13.5px] text-eyebrow">
                  No contact messages or error reports yet.
                </p>
              )}
            </CardContent>
          </Card>
        </section>
      </div>
    </div>
  );
}
