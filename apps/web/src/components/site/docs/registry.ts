import { DEVELOPERS_PAGES } from "./content/developers";
import { GETTING_STARTED_PAGES } from "./content/getting-started";
import { MODULES_COMPANY_OPS_PAGES } from "./content/modules-company-ops";
import { MODULES_CORE_WORK_PAGES } from "./content/modules-core-work";
import { MODULES_KNOWLEDGE_TALK_PAGES } from "./content/modules-knowledge-talk";
import { PLATFORM_PAGES } from "./content/platform";
import type {
  DocBlock,
  DocGroupId,
  DocGroupMeta,
  DocPage,
  DocSearchResult,
} from "./types";

export const DOC_GROUPS: DocGroupMeta[] = [
  {
    id: "getting-started",
    title: "Getting Started",
    description:
      "Create your organization, learn Kyren's multi-tenant model, and invite your team.",
    badge: "3 guides",
  },
  {
    id: "modules",
    title: "Modules",
    description:
      "In-depth guides with embedded walkthrough videos and interactive screens for all 14 modules.",
    badge: "14 modules",
  },
  {
    id: "platform",
    title: "Platform & Security",
    description:
      "Roles & overrides, 2FA, encryption, GDPR, ⌘K search, automations, and optional AI.",
    badge: "5 guides",
  },
  {
    id: "developers",
    title: "Developers & Self-Hosting",
    description:
      "REST API (/api/v1), webhook verification, Docker Compose + Caddy deployment, and Operator Console.",
    badge: "4 guides",
  },
];

export const DOC_PAGES: DocPage[] = [
  ...GETTING_STARTED_PAGES,
  ...MODULES_CORE_WORK_PAGES,
  ...MODULES_KNOWLEDGE_TALK_PAGES,
  ...MODULES_COMPANY_OPS_PAGES,
  ...PLATFORM_PAGES,
  ...DEVELOPERS_PAGES,
];

const PAGE_BY_SLUG = new Map<string, DocPage>(
  DOC_PAGES.map((page) => [page.slug, page]),
);

const GROUP_BY_ID = new Map<DocGroupId, DocGroupMeta>(
  DOC_GROUPS.map((group) => [group.id, group]),
);

export function getDocPage(slug: string): DocPage | undefined {
  return PAGE_BY_SLUG.get(slug);
}

export function getDocGroup(id: DocGroupId): DocGroupMeta | undefined {
  return GROUP_BY_ID.get(id);
}

export function getPagesByGroup(id: DocGroupId): DocPage[] {
  return DOC_PAGES.filter((page) => page.group === id);
}

export function getDocNeighbors(slug: string): {
  prev: DocPage | null;
  next: DocPage | null;
} {
  const index = DOC_PAGES.findIndex((page) => page.slug === slug);
  if (index === -1) return { prev: null, next: null };
  return {
    prev: index > 0 ? DOC_PAGES[index - 1]! : null,
    next: index < DOC_PAGES.length - 1 ? DOC_PAGES[index + 1]! : null,
  };
}

export function getAllDocPaths(): string[] {
  return [
    "/documentation",
    ...DOC_PAGES.map((page) => `/documentation/${page.slug}`),
  ];
}

function extractBlockText(block: DocBlock): string {
  switch (block.type) {
    case "paragraph":
      return block.text;
    case "list":
      return block.items
        .map((item) => [item.title, item.body].filter(Boolean).join(" "))
        .join(" ");
    case "callout":
      return `${block.title} ${block.body}`;
    case "steps":
      return block.items
        .map((item) =>
          [item.title, item.body, item.note].filter(Boolean).join(" "),
        )
        .join(" ");
    case "code":
      return [
        block.title,
        ...block.tabs.map((tab) => `${tab.label} ${tab.code}`),
      ]
        .filter(Boolean)
        .join(" ");
    case "table":
      return [
        block.caption,
        block.headers.join(" "),
        ...block.rows.map((row) => row.join(" ")),
      ]
        .filter(Boolean)
        .join(" ");
    case "permissions":
      return block.rows
        .map((row) => [row.action, row.note].filter(Boolean).join(" "))
        .join(" ");
    case "shortcuts":
      return block.items
        .map(
          (item) => `${item.keys.join("+")} ${item.action} ${item.scope ?? ""}`,
        )
        .join(" ");
    case "accordion":
      return block.items
        .map((item) => `${item.question} ${item.answer}`)
        .join(" ");
    case "links":
      return block.items
        .map((item) => `${item.label} ${item.description}`)
        .join(" ");
    case "video":
      return `${block.video.title} ${block.video.caption} ${block.video.highlights
        .map((h) => `${h.title} ${h.detail}`)
        .join(" ")}`;
  }
}

export function searchDocs(rawQuery: string, limit = 12): DocSearchResult[] {
  const query = rawQuery.trim().toLowerCase();
  if (!query) {
    return DOC_PAGES.slice(0, limit).map((page) => ({
      slug: page.slug,
      title: page.title,
      group: page.group,
      groupTitle: GROUP_BY_ID.get(page.group)?.title ?? page.group,
      summary: page.summary,
      badge: page.badge,
      snippet: page.summary,
      score: 1,
    }));
  }

  const terms = query.split(/\s+/).filter(Boolean);
  const results: DocSearchResult[] = [];

  for (const page of DOC_PAGES) {
    const titleLower = page.title.toLowerCase();
    const shortLower = (page.shortTitle ?? "").toLowerCase();
    const summaryLower = page.summary.toLowerCase();
    const keywordsLower = page.keywords.join(" ").toLowerCase();

    let score = 0;
    for (const term of terms) {
      if (shortLower === term) score += 40;
      if (titleLower.includes(term)) score += 20;
      if (shortLower.includes(term)) score += 16;
      if (keywordsLower.includes(term)) score += 14;
      if (summaryLower.includes(term)) score += 8;
    }

    let matchedSectionId: string | undefined;
    let matchedSectionTitle: string | undefined;
    let bestSectionScore = 0;
    let snippet = page.summary;

    for (const section of page.sections) {
      const secTitleLower = section.title.toLowerCase();
      const secBody = [
        section.summary ?? "",
        ...section.blocks.map(extractBlockText),
      ]
        .join(" ")
        .trim();
      const secBodyLower = secBody.toLowerCase();

      let secScore = 0;
      for (const term of terms) {
        if (secTitleLower.includes(term)) secScore += 12;
        if (secBodyLower.includes(term)) secScore += 4;
      }

      if (secScore > 0) {
        score += secScore;
        if (secScore > bestSectionScore) {
          bestSectionScore = secScore;
          matchedSectionId = section.id;
          matchedSectionTitle = section.title;
          snippet = section.summary ?? (secBody.slice(0, 140) || page.summary);
        }
      }
    }

    if (score > 0) {
      results.push({
        slug: page.slug,
        title: page.title,
        group: page.group,
        groupTitle: GROUP_BY_ID.get(page.group)?.title ?? page.group,
        summary: page.summary,
        badge: page.badge,
        sectionId: matchedSectionId,
        sectionTitle: matchedSectionTitle,
        snippet,
        score,
      });
    }
  }

  return results.sort((a, b) => b.score - a.score).slice(0, limit);
}
