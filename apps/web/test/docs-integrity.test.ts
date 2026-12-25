import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { moduleRegistry } from "@kyren/modules";
import { describe, expect, it } from "vitest";
import {
  DOC_PAGES,
  getAllDocPaths,
  getDocPage,
  searchDocs,
} from "../src/components/site/docs/registry";

const PUBLIC_VIDEOS_DIR = resolve(process.cwd(), "public/videos/modules");

describe("documentation integrity", () => {
  it("contains 26 subpages (27 total routes) and no /documentation/videos route", () => {
    expect(DOC_PAGES).toHaveLength(26);
    expect(getAllDocPaths()).toHaveLength(27);
    expect(getDocPage("videos")).toBeUndefined();
  });

  it("has unique slugs and unique section IDs per page", () => {
    const seenSlugs = new Set<string>();
    for (const page of DOC_PAGES) {
      expect(seenSlugs.has(page.slug)).toBe(false);
      seenSlugs.add(page.slug);
      expect(page.sections.length).toBeGreaterThan(0);

      const seenSections = new Set<string>();
      for (const section of page.sections) {
        expect(seenSections.has(section.id)).toBe(false);
        seenSections.add(section.id);
      }
    }
  });

  it("covers all 14 moduleRegistry modules with At-a-Glance summary, video (>=12s), valid chapters, and poster", () => {
    expect(moduleRegistry.length).toBe(14);

    for (const mod of moduleRegistry) {
      const page = getDocPage(`modules/${mod.id}`);
      expect(page, `Missing doc page for modules/${mod.id}`).toBeDefined();
      expect(page?.moduleId).toBe(mod.id);
      expect(page?.video?.moduleSlug).toBe(mod.id);

      expect(page?.atAGlance?.tldr.length).toBeGreaterThan(20);
      expect(page?.atAGlance?.routes.length).toBeGreaterThan(0);
      expect(page?.atAGlance?.keyActions.length).toBeGreaterThan(0);

      const mp4Path = resolve(PUBLIC_VIDEOS_DIR, `${mod.id}.mp4`);
      const posterPath = resolve(PUBLIC_VIDEOS_DIR, `${mod.id}.poster.webp`);
      expect(existsSync(mp4Path), `Missing ${mp4Path}`).toBe(true);
      expect(existsSync(posterPath), `Missing ${posterPath}`).toBe(true);

      const rawDur = execFileSync(
        "ffprobe",
        [
          "-v",
          "error",
          "-show_entries",
          "format=duration",
          "-of",
          "default=noprint_wrappers=1:nokey=1",
          mp4Path,
        ],
        { encoding: "utf8" },
      ).trim();
      const durationSeconds = Number.parseFloat(rawDur);
      expect(
        durationSeconds,
        `Video ${mod.id}.mp4 too short (${durationSeconds}s)`,
      ).toBeGreaterThanOrEqual(12);

      for (const h of page?.video?.highlights ?? []) {
        expect(
          h.seconds,
          `Chapter "${h.title}" (${h.seconds}s) exceeds ${mod.id}.mp4 duration (${durationSeconds}s)`,
        ).toBeLessThanOrEqual(durationSeconds);
      }
    }
  });

  it("resolves every internal /documentation/... link and section anchor", () => {
    for (const page of DOC_PAGES) {
      for (const section of page.sections) {
        for (const block of section.blocks) {
          if (block.type !== "links") continue;
          for (const item of block.items) {
            if (!item.href.startsWith("/documentation/")) continue;
            const [rawPath, hash] = item.href
              .replace("/documentation/", "")
              .split("#");
            const target = getDocPage(rawPath!);
            expect(
              target,
              `Broken link ${item.href} in ${page.slug}`,
            ).toBeDefined();
            if (hash) {
              const hasSection = target?.sections.some((s) => s.id === hash);
              expect(
                hasSection,
                `Broken anchor #${hash} in ${item.href} from ${page.slug}`,
              ).toBe(true);
            }
          }
        }
      }
    }
  });

  it("indexes module, platform, and developer pages in searchDocs", () => {
    expect(searchDocs("tasks")[0]?.slug).toBe("modules/tasks");
    expect(searchDocs("webhook")[0]?.slug).toBe("developers/webhooks");
    expect(
      searchDocs("permissions").some(
        (r) => r.slug === "platform/roles-and-permissions",
      ),
    ).toBe(true);
  });
});
