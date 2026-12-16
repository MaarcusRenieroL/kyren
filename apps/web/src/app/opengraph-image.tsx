import { readFile } from "node:fs/promises";
import path from "node:path";

import { ImageResponse } from "next/og";

import { brandColors } from "@kyren/ui/lib/theme-colors";

export const alt = "Kyren: projects, tasks and docs in one workspace";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpengraphImage() {
  const serif = await readFile(
    path.join(process.cwd(), "src/app/fonts/geist-latin-700-normal.woff"),
  );

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 80,
        background: brandColors.paper,
        color: brandColors.ink,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <svg width="56" height="56" viewBox="0 0 32 32" fill="none">
          <path
            d="M9 7.5v17M23.5 7.5 9 17l14.5 7.5"
            stroke={brandColors.accent}
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="9" cy="7.5" r="3.1" fill={brandColors.accent} />
          <circle cx="23.5" cy="24.5" r="3.1" fill={brandColors.accent} />
        </svg>
        <div style={{ fontSize: 40, fontWeight: 600, letterSpacing: -1 }}>
          Kyren
        </div>
      </div>
      <div
        style={{
          fontFamily: "Geist",
          fontSize: 112,
          lineHeight: 1.02,
          maxWidth: 940,
        }}
      >
        Projects, tasks and docs, all connected.
      </div>
    </div>,
    {
      ...size,
      fonts: [{ name: "Geist", data: serif, style: "normal" }],
    },
  );
}
