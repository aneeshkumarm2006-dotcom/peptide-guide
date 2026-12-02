import type { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import type { FieldValues, Resolver } from "react-hook-form";

/**
 * Generates a URL-safe lowercase kebab-case slug from a title/name/term.
 */
export function slugifyTitle(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

/**
 * Wraps `@hookform/resolvers/zod` so Zod v4 schemas with `.default()` or
 * `z.preprocess()` bind cleanly to strict `react-hook-form` form types.
 */
export function createZodFormResolver<TValues extends FieldValues>(
  schema: z.ZodType,
): Resolver<TValues> {
  // Zod v4 input/output inference diverges when .default() or z.preprocess() is present;
  // bridging the resolver signature here keeps every individual form strictly typed.
  return zodResolver(
    schema as unknown as Parameters<typeof zodResolver>[0],
  ) as unknown as Resolver<TValues>;
}
