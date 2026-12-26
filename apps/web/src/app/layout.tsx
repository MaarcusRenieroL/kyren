import type { Metadata, Viewport } from "next";
import { JSX } from "react";

import { themeColors } from "@kyren/ui/lib/theme-colors";

import "./globals.css";
import { fontVariables } from "./fonts";

export const metadata: Metadata = {
  // Shared links resolve their preview images against the real address.
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:3000",
  ),
  title: {
    default: "Kyren",
    template: "%s · Kyren",
  },
  description:
    "Projects, tasks and docs in one workspace, with roles and an audit log that go all the way down.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: themeColors.light },
    { media: "(prefers-color-scheme: dark)", color: themeColors.dark },
  ],
};

// This layout deliberately reads no cookies or headers. Public pages must stay
// static and CDN-cacheable; the providers live in the layouts that need them.
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>): JSX.Element {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`h-full antialiased ${fontVariables}`}
    >
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
