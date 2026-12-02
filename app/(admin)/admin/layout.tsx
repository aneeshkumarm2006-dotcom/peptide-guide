import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: {
    default: "Admin",
    template: `%s · Admin | ${SITE_NAME}`,
  },
  description: `Editorial administration for ${SITE_NAME}.`,
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
    },
  },
};

export default function AdminRootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <div className="min-h-screen bg-paper text-ink [--radius:0.5rem]">
      {children}
    </div>
  );
}
