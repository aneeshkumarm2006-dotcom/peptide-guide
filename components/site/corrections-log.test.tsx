import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CorrectionsLog } from "@/components/site/corrections-log";
import type { CorrectionDTO } from "@/lib/data/types";

describe("CorrectionsLog", () => {
  it("renders an honest empty state and Report an error link when no corrections exist", () => {
    const html = renderToStaticMarkup(<CorrectionsLog corrections={[]} />);
    expect(html).toContain('data-testid="corrections-empty-state"');
    expect(html).toContain("No published corrections yet");
    expect(html).toContain('href="/contact?type=error"');
    expect(html).toContain('href="/editorial-policy"');
  });

  it("renders chronological corrections with page link, path, date, and summary", () => {
    const sample: CorrectionDTO[] = [
      {
        id: "650000000000000000000001",
        slug: "2026-12-02-semaglutide-storage",
        page: "/peptides/semaglutide",
        pageTitle: "Semaglutide",
        date: "2026-12-02T00:00:00.000Z",
        summary:
          "Updated unopened pen storage range to match the prescribing leaflet.",
        sample: false,
        updatedAt: "2026-12-02T00:00:00.000Z",
      },
    ];

    const html = renderToStaticMarkup(<CorrectionsLog corrections={sample} />);
    expect(html).toContain('data-testid="corrections-list"');
    expect(html).toContain("1 logged correction");
    expect(html).toContain('href="/peptides/semaglutide"');
    expect(html).toContain("Semaglutide");
    expect(html).toContain("2 Dec 2026");
    expect(html).toContain(
      "Updated unopened pen storage range to match the prescribing leaflet.",
    );
  });
});
