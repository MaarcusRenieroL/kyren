import { moduleRegistry } from "@kyren/modules";
import type { MetadataRoute } from "next";
import { getAllDocPaths } from "~/src/components/site/docs/registry";

const base = process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:3000";

/** The public pages of the site. */
const pages = [
  "",
  "/modules",
  ...moduleRegistry.map((entry) => `/modules/${entry.id}`),
  ...getAllDocPaths(),
  "/pricing",
  "/about",
  "/security",
  "/roadmap",
  "/changelog",
  "/status",
  "/privacy",
  "/terms",
  "/cookies",
  "/dpa",
  "/subprocessors",
];

export default function sitemap(): MetadataRoute.Sitemap {
  return pages.map((path) => ({ url: `${base}${path}` }));
}
