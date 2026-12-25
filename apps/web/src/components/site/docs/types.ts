import type { ModuleId } from "@kyren/modules";

export type DocGroupId =
  | "getting-started"
  | "modules"
  | "platform"
  | "developers";

export interface DocGroupMeta {
  id: DocGroupId;
  title: string;
  description: string;
  badge?: string;
}

export interface DocVideoHighlight {
  time: string;
  seconds: number;
  title: string;
  detail: string;
}

export interface DocVideoConfig {
  moduleSlug: ModuleId;
  title: string;
  caption: string;
  durationLabel?: string;
  highlights: DocVideoHighlight[];
  showInteractiveScreens?: boolean;
}

export type DocBlock =
  | {
      type: "paragraph";
      text: string;
      emphasis?: string;
    }
  | {
      type: "list";
      ordered?: boolean;
      items: Array<{ title?: string; body: string }>;
    }
  | {
      type: "callout";
      variant: "note" | "tip" | "warning" | "security";
      title: string;
      body: string;
    }
  | {
      type: "steps";
      items: Array<{
        title: string;
        body: string;
        code?: string;
        note?: string;
      }>;
    }
  | {
      type: "code";
      title?: string;
      tabs: Array<{
        label: string;
        language: string;
        code: string;
      }>;
    }
  | {
      type: "table";
      caption?: string;
      headers: string[];
      rows: string[][];
    }
  | {
      type: "permissions";
      caption?: string;
      rows: Array<{
        action: string;
        levels: [number, number, number, number];
        note?: string;
      }>;
    }
  | {
      type: "shortcuts";
      items: Array<{
        keys: string[];
        action: string;
        scope?: string;
      }>;
    }
  | {
      type: "accordion";
      items: Array<{
        question: string;
        answer: string;
      }>;
    }
  | {
      type: "links";
      title?: string;
      items: Array<{
        label: string;
        href: string;
        description: string;
        badge?: string;
      }>;
    }
  | {
      type: "video";
      video: DocVideoConfig;
    };

export interface DocSection {
  id: string;
  title: string;
  summary?: string;
  blocks: DocBlock[];
}

export interface DocRelatedLink {
  label: string;
  href: string;
  description: string;
}

export interface DocSummaryCard {
  tldr: string;
  audience: string;
  routes: Array<{ path: string; label: string }>;
  keyActions: string[];
  outcome: string;
}

export interface DocPage {
  slug: string;
  group: DocGroupId;
  title: string;
  shortTitle?: string;
  summary: string;
  badge?: string;
  readingMinutes: number;
  updatedAt: string;
  moduleId?: ModuleId;
  atAGlance?: DocSummaryCard;
  video?: DocVideoConfig;
  keywords: string[];
  sections: DocSection[];
  relatedLinks?: DocRelatedLink[];
}

export interface DocSearchResult {
  slug: string;
  title: string;
  group: DocGroupId;
  groupTitle: string;
  summary: string;
  badge?: string;
  sectionId?: string;
  sectionTitle?: string;
  snippet: string;
  score: number;
}
