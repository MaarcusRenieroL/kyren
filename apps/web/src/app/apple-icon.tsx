import { ImageResponse } from "next/og";

import { brandColors } from "@kyren/ui/lib/theme-colors";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: brandColors.accent,
      }}
    >
      <svg width="112" height="112" viewBox="0 0 32 32" fill="none">
        <path
          d="M9 7.5v17M23.5 7.5 9 17l14.5 7.5"
          stroke={brandColors.onAccent}
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="9" cy="7.5" r="3.1" fill={brandColors.onAccent} />
        <circle cx="23.5" cy="24.5" r="3.1" fill={brandColors.onAccent} />
      </svg>
    </div>,
    size,
  );
}
