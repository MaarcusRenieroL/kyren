"use client";

import { useEffect, useState, type ReactNode } from "react";
import { authClient } from "@kyren/auth/client";
import { SiteClosingCta } from "./site-closing-cta";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";
import { SiteMobileMenu } from "./site-mobile-menu";

export type ThemeMode = "light" | "dark" | "system";

const STORAGE_KEY = "kyren-landing-theme";
const LEGACY_STORAGE_KEY = "zentro-landing-theme";

export function useSiteTheme() {
  const [mode, setMode] = useState<ThemeMode>("light");
  const [sysDark, setSysDark] = useState(false);

  useEffect(() => {
    try {
      const saved =
        localStorage.getItem(STORAGE_KEY) ??
        localStorage.getItem(LEGACY_STORAGE_KEY);
      if (saved === "light" || saved === "dark" || saved === "system") {
        setMode(saved);
      }
    } catch {
      // Storage blocked; light is default.
    }

    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const sync = () => setSysDark(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const chooseMode = (next: ThemeMode) => {
    setMode(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage errors.
    }
  };

  const resolvedTheme: "light" | "dark" =
    mode === "system" ? (sysDark ? "dark" : "light") : mode;

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", resolvedTheme === "dark");
    return () => {
      root.classList.remove("dark");
    };
  }, [resolvedTheme]);

  return { mode, resolvedTheme, chooseMode };
}

export function SiteShell({
  activeRoute,
  showClose = true,
  closeTitle,
  closeLead,
  children,
}: {
  activeRoute?:
    | "home"
    | "modules"
    | "docs"
    | "pricing"
    | "roadmap"
    | "security"
    | "changelog"
    | "legal"
    | "about"
    | "status";
  showClose?: boolean;
  closeTitle?: string;
  closeLead?: string;
  children: ReactNode;
}) {
  const { mode, resolvedTheme, chooseMode } = useSiteTheme();
  const [signedIn, setSignedIn] = useState<boolean>(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    let active = true;
    void authClient
      .getSession()
      .then(({ data }) => {
        if (active) setSignedIn(Boolean(data));
      })
      .catch(() => {
        if (active) setSignedIn(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [activeRoute]);

  return (
    <div
      className={
        resolvedTheme === "dark"
          ? "landing-dark min-h-screen overflow-x-clip"
          : "landing-light min-h-screen overflow-x-clip"
      }
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-md focus:bg-[var(--btn)] focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-[var(--btn-ink)]"
      >
        Skip to content
      </a>

      <SiteHeader
        activeRoute={activeRoute}
        signedIn={signedIn}
        menuOpen={menuOpen}
        onToggleMenu={() => setMenuOpen((prev) => !prev)}
        mode={mode}
        onChooseMode={chooseMode}
      />

      <SiteMobileMenu
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        activeRoute={activeRoute}
        signedIn={signedIn}
        mode={mode}
        onChooseMode={chooseMode}
      />

      <main id="main-content">{children}</main>

      {showClose ? (
        <SiteClosingCta
          signedIn={signedIn}
          title={closeTitle}
          lead={closeLead}
        />
      ) : null}

      <SiteFooter mode={mode} onChooseMode={chooseMode} />
    </div>
  );
}
