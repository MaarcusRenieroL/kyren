/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import { Fragment, useEffect, useState } from "react";
import { apiPath } from "~/src/lib/paths";
import { hrefOf } from "./common";
import { FooterTheme } from "./footer-theme";

export function SiteFooter({ v }: { v: any }) {
  const {
    showFooter,
    go,
    footProduct,
    footLive,
    footCompany,
    footLegal,
    th,
    thIc,
    setLight,
    setDark,
    setSys,
  } = v;
  const [health, setHealth] = useState<"checking" | "ok" | "unavailable">(
    "checking",
  );

  useEffect(() => {
    if (!showFooter) return;
    const controller = new AbortController();
    async function check() {
      try {
        const response = await fetch(apiPath("/api/health"), {
          cache: "no-store",
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(10000),
          ]),
        });
        const data = await response.json();
        if (!controller.signal.aborted) {
          setHealth(response.ok && data.status === "ok" ? "ok" : "unavailable");
        }
      } catch {
        if (!controller.signal.aborted) setHealth("unavailable");
      }
    }
    void check();
    return () => controller.abort();
  }, [showFooter]);

  if (!showFooter) return null;

  const statusDotColor =
    health === "ok"
      ? "var(--green)"
      : health === "unavailable"
        ? "var(--rose)"
        : "var(--ink3)";

  return (
    <footer
      style={{
        position: "relative",
        borderTop: "1px solid var(--line2)",
        padding: "56px var(--pr) 48px var(--px)",
        display: "grid",
        gridTemplateColumns: "var(--ftCols)",
        gap: "44px 40px",
      }}
    >
      <div
        style={{
          gridColumn: "var(--ftSpan)",
          display: "flex",
          flexDirection: "column",
          gap: "12px",
          minWidth: "0",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <span
            aria-hidden="true"
            style={{
              width: "22px",
              height: "22px",
              borderRadius: "7px",
              background: "var(--ink)",
              color: "var(--bg)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg width="14" height="14" viewBox="0 0 32 32" fill="none">
              <path
                d="M9 7.5v17M23.5 7.5 9 17l14.5 7.5"
                stroke="currentColor"
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="9" cy="7.5" r="3.1" fill="var(--accent)" />
              <circle cx="23.5" cy="24.5" r="3.1" fill="var(--accent)" />
            </svg>
          </span>
          <span
            style={{
              fontFamily:
                "var(--font-bricolage), var(--font-geist), sans-serif",
              fontWeight: "700",
              fontSize: "20px",
              letterSpacing: "-0.04em",
            }}
          >
            Kyren
          </span>
        </div>
        <span style={{ fontSize: "14px", color: "var(--ink2)" }}>
          The operating system for startups.
        </span>
        <a
          href={hrefOf(go.status)}
          onClick={go.status}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            fontFamily: "var(--font-geist-mono), ui-monospace, monospace",
            fontSize: "12px",
            color: "var(--ink2)",
            textDecoration: "none",
          }}
        >
          <span
            aria-hidden="true"
            style={{
              width: "7px",
              height: "7px",
              borderRadius: "99px",
              background: statusDotColor,
            }}
          ></span>
          Service status
        </a>
        <span
          style={{
            fontFamily: "var(--font-geist-mono), ui-monospace, monospace",
            fontSize: "11px",
            color: "var(--ink3)",
          }}
        >
          © 2026 Kyren
        </span>
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "10px",
          fontSize: "14px",
        }}
      >
        <span
          style={{
            fontFamily: "var(--font-geist-mono), ui-monospace, monospace",
            fontSize: "11px",
            letterSpacing: ".06em",
            textTransform: "uppercase",
            color: "var(--ink3)",
          }}
        >
          Product
        </span>
        <Link href="/" style={{ color: "var(--ink2)", textDecoration: "none" }}>
          Overview
        </Link>
        {footProduct.map((l: any, i50: number) => (
          <Fragment key={i50}>
            <a
              href={hrefOf(l.go)}
              onClick={l.go}
              style={{ color: "var(--ink2)", textDecoration: "none" }}
            >
              {l.t}
            </a>
          </Fragment>
        ))}
      </div>
      <div
        style={{
          gridColumn: "var(--ftSpan)",
          display: "flex",
          flexDirection: "column",
          gap: "10px",
          minWidth: "0",
        }}
      >
        <span
          style={{
            fontFamily: "var(--font-geist-mono), ui-monospace, monospace",
            fontSize: "11px",
            letterSpacing: ".06em",
            textTransform: "uppercase",
            color: "var(--ink3)",
          }}
        >
          Modules
        </span>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "6px 16px",
            fontSize: "14px",
          }}
        >
          {footLive.map((l: any, i51: number) => (
            <Fragment key={i51}>
              <a
                href={hrefOf(l.go)}
                onClick={l.go}
                style={{ color: "var(--ink)", textDecoration: "none" }}
              >
                {l.t}
              </a>
            </Fragment>
          ))}
        </div>
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "10px",
          fontSize: "14px",
        }}
      >
        <span
          style={{
            fontFamily: "var(--font-geist-mono), ui-monospace, monospace",
            fontSize: "11px",
            letterSpacing: ".06em",
            textTransform: "uppercase",
            color: "var(--ink3)",
          }}
        >
          Company
        </span>
        {footCompany.map((l: any, i53: number) => (
          <Fragment key={i53}>
            <a
              href={hrefOf(l.go)}
              onClick={l.go}
              style={{ color: "var(--ink2)", textDecoration: "none" }}
            >
              {l.t}
            </a>
          </Fragment>
        ))}
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "10px",
          fontSize: "14px",
        }}
      >
        <span
          style={{
            fontFamily: "var(--font-geist-mono), ui-monospace, monospace",
            fontSize: "11px",
            letterSpacing: ".06em",
            textTransform: "uppercase",
            color: "var(--ink3)",
          }}
        >
          Legal
        </span>
        {footLegal.map((l: any, i54: number) => (
          <Fragment key={i54}>
            <a
              href={hrefOf(l.go)}
              onClick={l.go}
              style={{ color: "var(--ink2)", textDecoration: "none" }}
            >
              {l.t}
            </a>
          </Fragment>
        ))}
      </div>
      <FooterTheme
        th={th}
        thIc={thIc}
        setLight={setLight}
        setDark={setDark}
        setSys={setSys}
      />
    </footer>
  );
}
