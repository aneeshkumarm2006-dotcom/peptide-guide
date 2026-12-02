import { ALLOWED_SOURCE_DOMAINS } from "@/scripts/content/banned";

export { ALLOWED_SOURCE_DOMAINS };

const MARKDOWN_LINK_REGEX =
  /\[[^\]]*\]\(\s*((?:[^()\s]|\([^()\s]*\))+)(?:\s+["'][^"']*["'])?\s*\)/g;
const RAW_HTTP_URL_REGEX = /https?:\/\/[^\s<>"'\]]+/gi;
const TRACKING_QUERY_REGEX =
  /[?&](?:utm_[^=&\s#]*|ref=|aff(?:$|_|id|iliate)[^=&\s#]*=)/i;

/** Returns true when `hostname` matches an allowed source domain or subdomain. */
export function isAllowedSourceDomain(
  hostname: string,
  allowlist: readonly string[] = ALLOWED_SOURCE_DOMAINS,
): boolean {
  const host = hostname.trim().toLowerCase().replace(/\.$/, "");
  if (!host) return false;
  return allowlist.some((allowed) => {
    const domain = allowed.trim().toLowerCase();
    return host === domain || host.endsWith(`.${domain}`);
  });
}

/** Checks a URL for disallowed tracking query parameters (`utm_`, `ref=`, `aff`). */
export function findTrackingParam(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    for (const [key] of parsed.searchParams.entries()) {
      const lower = key.toLowerCase();
      if (
        lower.startsWith("utm_") ||
        lower === "ref" ||
        /^aff(?:$|_|id|iliate)/i.test(lower)
      ) {
        return key;
      }
    }
  } catch {
    // Fall back to raw query string inspection when URL is relative or partially formed.
  }

  const rawMatch = TRACKING_QUERY_REGEX.exec(rawUrl);
  if (rawMatch) {
    return rawMatch[0].slice(1).replace(/=$/, "");
  }
  return null;
}

function cleanTrailingUrlPunctuation(raw: string): string {
  let url = raw.trim();
  while (/[.,;:!?'"`]$/.test(url)) {
    url = url.slice(0, -1);
  }
  while (url.endsWith(")")) {
    const opens = (url.match(/\(/g) ?? []).length;
    const closes = (url.match(/\)/g) ?? []).length;
    if (closes > opens) {
      url = url.slice(0, -1);
    } else {
      break;
    }
  }
  return url;
}

export interface ExtractedUrl {
  url: string;
  start: number;
  end: number;
}

/** Extracts external HTTP(S) and protocol-relative URLs from one line of text. */
export function extractUrlsFromLine(line: string): ExtractedUrl[] {
  const found: ExtractedUrl[] = [];
  const seenSpans = new Set<string>();

  MARKDOWN_LINK_REGEX.lastIndex = 0;
  for (const match of line.matchAll(MARKDOWN_LINK_REGEX)) {
    const rawTarget = match[1]?.trim() ?? "";
    if (!rawTarget) continue;
    const isExternal =
      /^https?:\/\//i.test(rawTarget) || rawTarget.startsWith("//");
    const hasQuery = rawTarget.includes("?");
    if (!isExternal && !hasQuery) continue;

    const fullStart = match.index ?? 0;
    const targetOffset = match[0].indexOf(rawTarget);
    const start = fullStart + Math.max(targetOffset, 0);
    const cleaned = cleanTrailingUrlPunctuation(rawTarget);
    const end = start + cleaned.length;
    const spanKey = `${start}:${end}`;
    if (!seenSpans.has(spanKey)) {
      seenSpans.add(spanKey);
      found.push({ url: cleaned, start, end });
    }
  }

  RAW_HTTP_URL_REGEX.lastIndex = 0;
  for (const match of line.matchAll(RAW_HTTP_URL_REGEX)) {
    const cleaned = cleanTrailingUrlPunctuation(match[0]);
    const start = match.index ?? 0;
    const end = start + cleaned.length;
    const overlaps = found.some(
      (item) => start >= item.start && start < item.end,
    );
    if (!overlaps) {
      found.push({ url: cleaned, start, end });
    }
  }

  return found;
}

export interface OutboundLinkViolation {
  url: string;
  reason: "disallowed-domain" | "tracking-param" | "malformed-url";
  detail: string;
}

/**
 * Validates a single URL (from prose or a structured URL field) against the
 * shared source-domain allowlist and tracking-parameter ban.
 */
export function inspectOutboundUrl(
  rawUrl: string,
  options: {
    allowlist?: readonly string[];
    skipDomainCheck?: boolean;
  } = {},
): OutboundLinkViolation[] {
  const allowlist = options.allowlist ?? ALLOWED_SOURCE_DOMAINS;
  const trimmed = rawUrl.trim();
  if (!trimmed) return [];

  const violations: OutboundLinkViolation[] = [];
  const normalizedUrl = trimmed.startsWith("//") ? `https:${trimmed}` : trimmed;

  const trackingParam = findTrackingParam(normalizedUrl);
  if (trackingParam) {
    violations.push({
      url: trimmed,
      reason: "tracking-param",
      detail: `Disallowed tracking parameter "${trackingParam}"`,
    });
  }

  if (!options.skipDomainCheck && /^https?:\/\//i.test(normalizedUrl)) {
    try {
      const parsed = new URL(normalizedUrl);
      if (!isAllowedSourceDomain(parsed.hostname, allowlist)) {
        violations.push({
          url: trimmed,
          reason: "disallowed-domain",
          detail: `Domain "${parsed.hostname}" is not on the allowed source domain list`,
        });
      }
    } catch {
      violations.push({
        url: trimmed,
        reason: "malformed-url",
        detail: `Malformed outbound URL "${trimmed}"`,
      });
    }
  }

  return violations;
}

const FENCE_LINE_REGEX = /^\s*(`{3,}|~{3,})/;

/**
 * Extracts and validates all outbound URLs inside a Markdown or plain-text
 * string, skipping fenced code blocks.
 */
export function inspectOutboundLinksInText(
  text: string,
  allowlist: readonly string[] = ALLOWED_SOURCE_DOMAINS,
): OutboundLinkViolation[] {
  if (!text || text.trim().length === 0) return [];
  const violations: OutboundLinkViolation[] = [];
  const lines = text.split(/\r?\n/);

  let activeFenceChar: "`" | "~" | null = null;
  let activeFenceLength = 0;

  for (const rawLine of lines) {
    const fenceMatch = FENCE_LINE_REGEX.exec(rawLine);
    if (fenceMatch) {
      const fence = fenceMatch[1]!;
      const fenceChar = fence[0] as "`" | "~";
      if (activeFenceChar === null) {
        activeFenceChar = fenceChar;
        activeFenceLength = fence.length;
        continue;
      }
      if (fenceChar === activeFenceChar && fence.length >= activeFenceLength) {
        activeFenceChar = null;
        activeFenceLength = 0;
        continue;
      }
    }
    if (activeFenceChar !== null) continue;

    const urls = extractUrlsFromLine(rawLine);
    for (const item of urls) {
      violations.push(...inspectOutboundUrl(item.url, { allowlist }));
    }
  }

  return violations;
}
