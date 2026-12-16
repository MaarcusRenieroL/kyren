import type { MetadataRoute } from "next";
import { brandColors, themeColors } from "@kyren/ui/lib/theme-colors";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Kyren — Company OS",
    short_name: "Kyren",
    description:
      "Self-hosted modular work platform for projects, tasks, docs, chat, calendar, whiteboards, service desks, HR, and payroll.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: themeColors.dark,
    theme_color: brandColors.accent,
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
      {
        src: "/apple-icon",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
