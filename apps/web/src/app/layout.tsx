import type { Metadata, Viewport } from "next";
import { cookies, headers } from "next/headers";
import { JSX } from "react";

import { Toaster } from "@kyren/ui/shadcn/sonner";
import {
  densityCookie,
  legacyDensityCookie,
  parseDensity,
  themeColors,
} from "@kyren/ui/lib/theme-colors";

import "./globals.css";
import { fontVariables } from "./fonts";
import { ThemeProvider } from "../components/providers/theme-provider";
import { AppTRPCProvider } from "../components/providers/trpc-provider";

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

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>): Promise<JSX.Element> {
  const cookieStore = await cookies();
  const density = parseDensity(
    cookieStore.get(densityCookie)?.value ??
      cookieStore.get(legacyDensityCookie)?.value,
  );
  // Set by the proxy; the CSP lets only scripts carrying it run.
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <html
      lang="en"
      suppressHydrationWarning
      data-density={density}
      className={`h-full antialiased ${fontVariables}`}
    >
      <head>
        {/* Marks the page as scripted before first paint, so reveal effects
            only hide content when they are guaranteed to show it again. */}
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{
            __html: "document.documentElement.classList.add('js')",
          }}
        />
      </head>
      <body className="font-sans antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
          nonce={nonce}
        >
          <AppTRPCProvider>{children}</AppTRPCProvider>
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
