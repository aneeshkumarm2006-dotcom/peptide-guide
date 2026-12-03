import { describe, expect, it } from "vitest";
import { formatIsoDate } from "@/components/tools/calc-format";

describe("formatIsoDate", () => {
  it("formats a year-month-day string", () => {
    expect(formatIsoDate("2026-12-31")).toBe("31 Dec 2026");
    expect(formatIsoDate("2027-01-05")).toBe("5 Jan 2027");
  });

  it("returns anything else unchanged", () => {
    expect(formatIsoDate("")).toBe("");
    expect(formatIsoDate("31/12/2026")).toBe("31/12/2026");
    expect(formatIsoDate("2026-13-01")).toBe("2026-13-01");
  });
});
