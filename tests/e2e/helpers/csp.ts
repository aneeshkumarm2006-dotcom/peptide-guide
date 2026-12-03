import type { Page } from "@playwright/test";

export interface CspViolation {
  directive: string;
  blockedURI: string;
  sourceFile: string;
  sample: string;
}

/**
 * Records `securitypolicyviolation` events (and CSP console errors) across every
 * document the page loads, including navigations. Call before `page.goto`.
 */
export async function recordCspViolations(page: Page): Promise<{
  read: () => Promise<CspViolation[]>;
  consoleMessages: string[];
}> {
  const violations: CspViolation[] = [];
  const consoleMessages: string[] = [];

  page.on("console", (message) => {
    const text = message.text();
    if (/content security policy/i.test(text)) {
      consoleMessages.push(text);
    }
  });
  await page.exposeFunction("__reportCspViolation", (violation: CspViolation) => {
    violations.push(violation);
  });
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (event) => {
      (
        window as unknown as {
          __reportCspViolation: (violation: unknown) => void;
        }
      ).__reportCspViolation({
        directive: event.violatedDirective,
        blockedURI: event.blockedURI,
        sourceFile: event.sourceFile,
        sample: event.sample,
      });
    });
  });

  return {
    consoleMessages,
    // Give in-flight violation callbacks a turn to land before reading.
    read: async () => {
      await page.waitForTimeout(150);
      return [...violations];
    },
  };
}
