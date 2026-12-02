/**
 * Admin editorial policy flags.
 */

/**
 * Single switch controlling whether missing medical reviewer / review date on
 * health pages blocks publishing.
 *
 * While Decision D2 (contracting a medical reviewer) is open, this defaults to
 * `false` so missing reviewer metadata surfaces as a warning instead of
 * blocking dev/staging publishes. Flip to `true` at launch.
 */
export const REQUIRE_REVIEWER_TO_PUBLISH = false;

/** Default page size for admin collection tables. */
export const ADMIN_LIST_PAGE_SIZE = 20;

/** Minimum unique word count required for per-vial pages (Stage 12 / P1). */
export const PER_VIAL_MIN_WORDS = 200;
