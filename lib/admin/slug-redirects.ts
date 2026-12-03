import type { PersonRole, PostType } from "@/lib/schemas/common";
import { normalizeRoutePath } from "@/lib/schemas/common";

export type RedirectableSectionKey =
  | "peptides"
  | "blends"
  | "goals"
  | "comparisons"
  | "glossary"
  | "posts"
  | "pages"
  | "people";

export interface PublicPathTarget {
  section: RedirectableSectionKey;
  slug: string;
  postType?: PostType;
  personRole?: PersonRole;
}

export interface PlannedSlugRedirect {
  from: string;
  to: string;
  code: 301;
  note: string;
}

/**
 * Computes the canonical public path(s) for an entity. People with role "both"
 * occupy both `/authors/{slug}` and `/reviewers/{slug}`.
 */
export function getPublicPathsForEntity(target: PublicPathTarget): string[] {
  const cleanSlug = target.slug.trim().toLowerCase();
  if (!cleanSlug) return [];

  switch (target.section) {
    case "peptides":
      return [normalizeRoutePath(`/peptides/${cleanSlug}`)];
    case "blends":
      return [normalizeRoutePath(`/peptides/blends/${cleanSlug}`)];
    case "goals":
      return [normalizeRoutePath(`/categories/${cleanSlug}`)];
    case "comparisons":
      return [normalizeRoutePath(`/compare/${cleanSlug}`)];
    case "glossary":
      return [normalizeRoutePath(`/glossary/${cleanSlug}`)];
    case "posts": {
      const base = target.postType === "news" ? "/news" : "/guides";
      return [normalizeRoutePath(`${base}/${cleanSlug}`)];
    }
    case "pages":
      return [normalizeRoutePath(`/${cleanSlug}`)];
    case "people": {
      if (target.personRole === "author") {
        return [normalizeRoutePath(`/authors/${cleanSlug}`)];
      }
      if (target.personRole === "reviewer") {
        return [normalizeRoutePath(`/reviewers/${cleanSlug}`)];
      }
      return [
        normalizeRoutePath(`/authors/${cleanSlug}`),
        normalizeRoutePath(`/reviewers/${cleanSlug}`),
      ];
    }
  }
}

/**
 * Computes automatic 301 redirect rules when an entity's slug (or post type)
 * changes. Returns an empty array if the canonical path(s) did not change.
 */
export function planSlugRedirects(
  previous: PublicPathTarget,
  next: PublicPathTarget,
): PlannedSlugRedirect[] {
  if (previous.section !== next.section) {
    return [];
  }

  const oldPaths = getPublicPathsForEntity(previous);
  const newPaths = getPublicPathsForEntity(next);
  if (oldPaths.length === 0 || newPaths.length === 0) {
    return [];
  }

  const rules: PlannedSlugRedirect[] = [];

  if (previous.section === "people") {
    // Pair author -> author and reviewer -> reviewer when applicable.
    for (const oldPath of oldPaths) {
      if (newPaths.includes(oldPath)) continue;
      const prefix = oldPath.startsWith("/authors/") ? "/authors/" : "/reviewers/";
      const matchingNew =
        newPaths.find((p) => p.startsWith(prefix)) ?? newPaths[0]!;
      if (oldPath !== matchingNew) {
        rules.push({
          from: oldPath,
          to: matchingNew,
          code: 301,
          note: `Auto-created on ${previous.section} slug change`,
        });
      }
    }
    return rules;
  }

  const oldPath = oldPaths[0]!;
  const newPath = newPaths[0]!;
  if (oldPath === newPath) {
    return [];
  }

  rules.push({
    from: oldPath,
    to: newPath,
    code: 301,
    note: `Auto-created on ${previous.section} slug change`,
  });
  return rules;
}
