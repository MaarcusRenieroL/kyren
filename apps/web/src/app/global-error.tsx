"use client";

import "./globals.css";

import { useEffect, useState } from "react";

import { Logo } from "@kyren/ui/components/logo";
import { Button } from "@kyren/ui/shadcn/button";

import { fontVariables } from "./fonts";
import { ThemeProvider } from "../components/providers/theme-provider";

type Props = {
  error: Error & { digest?: string };
  reset: () => void;
};

/**
 * The app failed to boot: the root layout itself is gone, so this renders its
 * own html and body with theme and font CSS variables, without revealing raw error messages.
 */
export default function GlobalError({ error, reset }: Props) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    console.error(error);
  }, [error]);

  const details = [
    error.digest ? `Reference: req_${error.digest}` : "Reference: unavailable",
    `Timestamp: ${new Date().toISOString()}`,
  ].join("\n");

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`h-full antialiased ${fontVariables}`}
    >
      <body className="min-h-screen bg-canvas font-sans text-ink antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <main className="flex min-h-screen flex-col px-10 py-7">
            <Logo />
            <div className="mx-auto my-auto flex w-full max-w-[560px] flex-col gap-4">
              <p className="eyebrow">SOMETHING WENT WRONG</p>
              <h1 className="font-display font-semibold text-3xl leading-tight tracking-tight text-ink sm:text-4xl">
                Kyren couldn’t start.
              </h1>
              <p className="max-w-[500px] text-base leading-6 text-ink-2">
                Part of the app didn’t load, usually after an update or a
                dropped connection. Reloading fixes it almost every time.
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button size="lg" onClick={() => window.location.reload()}>
                  Reload Kyren
                </Button>
                <Button
                  variant="outline"
                  size="lg"
                  onClick={() => {
                    void navigator.clipboard?.writeText(details).then(() => {
                      setCopied(true);
                    });
                  }}
                >
                  {copied ? "Copied" : "Copy error details"}
                </Button>
                <Button variant="ghost" size="lg" onClick={reset}>
                  Try without reloading
                </Button>
              </div>
              <pre className="mt-2 overflow-x-auto rounded-md border border-hairline bg-surface px-4 py-3.5 font-mono text-xs leading-5 whitespace-pre-wrap text-ink-2">
                {details}
              </pre>
            </div>
          </main>
        </ThemeProvider>
      </body>
    </html>
  );
}
