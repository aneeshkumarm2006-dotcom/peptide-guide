"use client";

import Link from "next/link";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          backgroundColor: "#F3F7F8",
          color: "#0C1A24",
          fontFamily:
            'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px",
        }}
      >
        <main
          style={{
            maxWidth: "560px",
            width: "100%",
            backgroundColor: "#FFFFFF",
            border: "1px solid #D9E3E7",
            borderRadius: "20px",
            padding: "32px",
          }}
        >
          <p
            style={{
              margin: 0,
              fontSize: "12px",
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: "#52626E",
            }}
          >
            My Peptide Guide · Error
          </p>
          <h1
            style={{
              margin: "12px 0 0",
              fontSize: "32px",
              lineHeight: 1.15,
              fontWeight: 500,
              color: "#0C1A24",
            }}
          >
            Something went wrong.
          </h1>
          <p
            style={{
              margin: "14px 0 0",
              fontSize: "16px",
              lineHeight: 1.6,
              color: "#384853",
            }}
          >
            An unexpected error interrupted this page. Try reloading below, or
            return to the home page.
          </p>
          {error.digest ? (
            <p
              style={{
                margin: "12px 0 0",
                fontSize: "12.5px",
                color: "#52626E",
                fontFamily: "monospace",
              }}
            >
              Reference: {error.digest}
            </p>
          ) : null}
          <div style={{ marginTop: "24px", display: "flex", gap: "12px", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={() => reset()}
              style={{
                height: "42px",
                padding: "0 20px",
                borderRadius: "999px",
                border: "none",
                backgroundColor: "#1E2E39",
                color: "#FFFFFF",
                fontSize: "14.5px",
                fontWeight: 500,
                cursor: "pointer",
              }}
            >
              Try again
            </button>
            <Link
              href="/"
              style={{
                display: "inline-flex",
                alignItems: "center",
                height: "42px",
                padding: "0 20px",
                borderRadius: "999px",
                border: "1px solid #D9E3E7",
                backgroundColor: "#FFFFFF",
                color: "#0C1A24",
                fontSize: "14.5px",
                fontWeight: 500,
                textDecoration: "none",
              }}
            >
              Back to home
            </Link>
          </div>
        </main>
      </body>
    </html>
  );
}
