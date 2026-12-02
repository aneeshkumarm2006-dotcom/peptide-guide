import type { ContentStatus } from "@/lib/schemas/common";

export const REVIEW_CYCLE_MONTHS = 6;
export const REVIEW_HORIZON_DAYS = 30;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export type ReviewDueState =
  | "overdue"
  | "never-reviewed"
  | "due-soon"
  | "current";

export interface ReviewablePageInput {
  id: string;
  collection:
    | "peptides"
    | "blends"
    | "goals"
    | "comparisons"
    | "glossary"
    | "posts";
  collectionLabel: string;
  title: string;
  slug: string;
  status: ContentStatus;
  lastReviewed: Date | string | null;
  href: string;
}

export interface ReviewDueItem {
  id: string;
  collection: ReviewablePageInput["collection"];
  collectionLabel: string;
  title: string;
  slug: string;
  status: ContentStatus;
  lastReviewed: string | null;
  dueDate: string | null;
  state: Exclude<ReviewDueState, "current">;
  daysUntilDue: number | null;
  statusLabel: string;
  href: string;
}

/**
 * Adds calendar months in UTC while clamping month-end days
 * (for example, 31 Aug + 6 months -> 28 Feb / 29 Feb).
 */
export function addUtcMonths(date: Date, months: number): Date {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + months;
  const day = date.getUTCDate();
  const targetYear = year + Math.floor(month / 12);
  const targetMonth = ((month % 12) + 12) % 12;
  const lastDayOfTargetMonth = new Date(
    Date.UTC(targetYear, targetMonth + 1, 0),
  ).getUTCDate();

  return new Date(
    Date.UTC(
      targetYear,
      targetMonth,
      Math.min(day, lastDayOfTargetMonth),
      date.getUTCHours(),
      date.getUTCMinutes(),
      date.getUTCSeconds(),
      date.getUTCMilliseconds(),
    ),
  );
}

export function evaluatePageReviewState(
  lastReviewed: Date | string | null | undefined,
  now = new Date(),
  horizonDays = REVIEW_HORIZON_DAYS,
): {
  state: ReviewDueState;
  dueDate: Date | null;
  daysUntilDue: number | null;
  statusLabel: string;
} {
  if (!lastReviewed) {
    return {
      state: "never-reviewed",
      dueDate: null,
      daysUntilDue: null,
      statusLabel: "Never reviewed",
    };
  }

  const reviewedDate =
    lastReviewed instanceof Date ? lastReviewed : new Date(lastReviewed);
  if (Number.isNaN(reviewedDate.getTime())) {
    return {
      state: "never-reviewed",
      dueDate: null,
      daysUntilDue: null,
      statusLabel: "Never reviewed",
    };
  }

  const dueDate = addUtcMonths(reviewedDate, REVIEW_CYCLE_MONTHS);
  const diffMs = dueDate.getTime() - now.getTime();
  const horizonMs = horizonDays * MS_PER_DAY;

  if (diffMs <= 0) {
    const overdueDays = Math.floor(Math.abs(diffMs) / MS_PER_DAY);
    return {
      state: "overdue",
      dueDate,
      daysUntilDue: -overdueDays,
      statusLabel:
        overdueDays === 0
          ? "Due today"
          : `Overdue by ${overdueDays} ${overdueDays === 1 ? "day" : "days"}`,
    };
  }

  const daysUntilDue = Math.ceil(diffMs / MS_PER_DAY);
  if (diffMs <= horizonMs) {
    return {
      state: "due-soon",
      dueDate,
      daysUntilDue,
      statusLabel: `Due in ${daysUntilDue} ${daysUntilDue === 1 ? "day" : "days"}`,
    };
  }

  return {
    state: "current",
    dueDate,
    daysUntilDue,
    statusLabel: "Current",
  };
}

const STATE_PRIORITY: Record<Exclude<ReviewDueState, "current">, number> = {
  overdue: 0,
  "due-soon": 1,
  "never-reviewed": 2,
};

/**
 * Computes pages due for re-review in the next `horizonDays` (6-month cycle
 * from `lastReviewed`), plus any page with no `lastReviewed` date marked
 * "Never reviewed". Sorted: overdue first, then due soonest, then never reviewed.
 */
export function computePagesDueForReview(
  pages: readonly ReviewablePageInput[],
  now = new Date(),
  horizonDays = REVIEW_HORIZON_DAYS,
): ReviewDueItem[] {
  const results: ReviewDueItem[] = [];

  for (const page of pages) {
    const evaluated = evaluatePageReviewState(
      page.lastReviewed,
      now,
      horizonDays,
    );
    if (evaluated.state === "current") {
      continue;
    }

    const lastReviewedIso =
      page.lastReviewed instanceof Date
        ? page.lastReviewed.toISOString()
        : typeof page.lastReviewed === "string" &&
            !Number.isNaN(new Date(page.lastReviewed).getTime())
          ? new Date(page.lastReviewed).toISOString()
          : null;

    results.push({
      id: page.id,
      collection: page.collection,
      collectionLabel: page.collectionLabel,
      title: page.title,
      slug: page.slug,
      status: page.status,
      lastReviewed: lastReviewedIso,
      dueDate: evaluated.dueDate ? evaluated.dueDate.toISOString() : null,
      state: evaluated.state,
      daysUntilDue: evaluated.daysUntilDue,
      statusLabel: evaluated.statusLabel,
      href: page.href,
    });
  }

  results.sort((a, b) => {
    const priorityDiff = STATE_PRIORITY[a.state] - STATE_PRIORITY[b.state];
    if (priorityDiff !== 0) {
      return priorityDiff;
    }
    if (a.daysUntilDue !== null && b.daysUntilDue !== null) {
      if (a.daysUntilDue !== b.daysUntilDue) {
        return a.daysUntilDue - b.daysUntilDue;
      }
    }
    if (a.status !== b.status) {
      return a.status === "published" ? -1 : 1;
    }
    return a.title.localeCompare(b.title);
  });

  return results;
}
