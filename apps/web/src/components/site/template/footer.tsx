/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import { Fragment, useEffect, useState } from "react";
import { apiPath } from "~/src/lib/paths";
import { hrefOf } from "./common";
import { FooterTheme } from "./footer-theme";

const mono = "var(--font-geist-mono), ui-monospace, monospace";
const display = "var(--font-bricolage), var(--font-geist), sans-serif";
const serif = "var(--font-instrument-serif), serif";

const colHeading = {
  fontFamily: mono,
  fontSize: "11px",
  letterSpacing: ".08em",
  textTransform: "uppercase" as const,
  color: "var(--ink3)",
};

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
    signedIn,
    m,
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

  const statusLabel =
    health === "ok"
      ? "All systems operational"
      : health === "unavailable"
        ? "Status unavailable"
        : "Checking status";

  return (
    <footer
      style={{
        position: "relative",
        overflow: "hidden",
        background: "var(--band)",
        borderTop: "1px solid var(--line)",
        padding: "72px var(--pr) 32px var(--px)",
      }}
    >
      <span
        aria-hidden="true"
        style={{
          position: "absolute",
          left: "calc(var(--tx) - 4.5px)",
          top: "-4.5px",
          width: "9px",
          height: "9px",
          borderRadius: "999px",
          background: "var(--accent)",
          boxShadow: "var(--glow)",
        }}
      />

      <div
        style={{
          paddingBottom: "48px",
          borderBottom: "1px solid var(--line2)",
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "flex-end",
          gap: "28px 48px",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "18px",
            minWidth: "0",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              flexWrap: "wrap",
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
                  fontFamily: display,
                  fontWeight: "700",
                  fontSize: "20px",
                  letterSpacing: "-0.04em",
                }}
              >
                Kyren
              </span>
            </div>

            <a
              href={hrefOf(go.status)}
              onClick={go.status}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                background: "var(--tile)",
                border: "1px solid var(--line2)",
                borderRadius: "999px",
                padding: "5px 12px",
                fontFamily: mono,
                fontSize: "11px",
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
              {statusLabel}
            </a>
          </div>

          <p
            style={{
              margin: "0",
              fontFamily: display,
              fontWeight: "700",
              fontSize: "clamp(24px, 2.8vw, 34px)",
              lineHeight: "1.08",
              letterSpacing: "-0.035em",
              maxWidth: "24ch",
              color: "var(--ink)",
            }}
          >
            One workspace. Every team.{" "}
            <em
              style={{
                fontFamily: serif,
                fontStyle: "italic",
                fontWeight: "400",
                fontSize: "1.08em",
                letterSpacing: "-0.01em",
              }}
            >
              Zero
            </em>{" "}
            per-seat tax.
          </p>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
          <Link
            href={signedIn ? "/dashboard" : "/auth/sign-up"}
            className="l-btn"
            style={{
              display: "inline-flex",
              alignItems: "center",
              height: "42px",
              padding: "0 20px",
              borderRadius: "999px",
              background: "var(--btn)",
              color: "var(--btn-ink)",
              fontSize: "14px",
              fontWeight: "600",
              textDecoration: "none",
            }}
          >
            {signedIn ? "Open Kyren" : "Get started"}
          </Link>
          <Link
            href="/pricing#calculator"
            style={{
              display: "inline-flex",
              alignItems: "center",
              height: "42px",
              padding: "0 18px",
              borderRadius: "999px",
              border: "1px solid var(--line)",
              background: "var(--tile)",
              color: "var(--ink)",
              fontSize: "14px",
              fontWeight: "500",
              textDecoration: "none",
            }}
          >
            Build your plan
          </Link>
        </div>
      </div>

      <div
        style={{
          padding: "48px 0",
          display: "grid",
          gridTemplateColumns: m
            ? "minmax(0, 1fr)"
            : "minmax(0, 1.1fr) minmax(0, 1.3fr)",
          gap: "44px 56px",
          alignItems: "start",
        }}
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
            gap: "28px 24px",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "10px",
              fontSize: "14px",
            }}
          >
            <span style={colHeading}>01 · Product</span>
            <Link
              href="/"
              style={{ color: "var(--ink2)", textDecoration: "none" }}
            >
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
              display: "flex",
              flexDirection: "column",
              gap: "10px",
              fontSize: "14px",
            }}
          >
            <span style={colHeading}>02 · Company</span>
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
            <span style={colHeading}>03 · Legal</span>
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
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "14px",
            minWidth: "0",
          }}
        >
          <span style={colHeading}>
            04 · Modules — All {footLive.length} live
          </span>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
            {footLive.map((l: any, i51: number) => (
              <Fragment key={i51}>
                <a
                  href={hrefOf(l.go)}
                  onClick={l.go}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "7px",
                    background: "var(--tile)",
                    border: "1px solid var(--line2)",
                    borderRadius: "999px",
                    padding: "6px 13px",
                    fontSize: "13px",
                    color: "var(--ink)",
                    textDecoration: "none",
                  }}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      width: "6px",
                      height: "6px",
                      borderRadius: "99px",
                      background: "var(--green)",
                    }}
                  />
                  {l.t}
                </a>
              </Fragment>
            ))}
          </div>
        </div>
      </div>

      <div
        aria-hidden="true"
        style={{
          userSelect: "none",
          pointerEvents: "none",
          fontFamily: display,
          fontWeight: "700",
          fontSize: "clamp(68px, 12vw, 156px)",
          lineHeight: "0.82",
          letterSpacing: "-0.06em",
          color: "var(--ink)",
          opacity: 0.06,
          marginBottom: "-14px",
        }}
      >
        Kyren
      </div>

      <div
        style={{
          position: "relative",
          paddingTop: "22px",
          borderTop: "1px solid var(--line2)",
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "16px 24px",
        }}
      >
        <span
          style={{
            fontFamily: mono,
            fontSize: "11.5px",
            color: "var(--ink3)",
          }}
        >
          © 2026 Kyren · Cloud &amp; Self-Hosted Company OS
        </span>
        <FooterTheme
          th={th}
          thIc={thIc}
          setLight={setLight}
          setDark={setDark}
          setSys={setSys}
        />
      </div>
    </footer>
  );
}
