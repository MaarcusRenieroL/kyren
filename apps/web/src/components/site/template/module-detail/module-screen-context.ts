/* eslint-disable @typescript-eslint/no-explicit-any */
import type { CSSProperties } from "react";
import { ic } from "../../site-data";
import { MD } from "../../site-data/site-data-modules";
import {
  buildTdProps,
  buildTl,
  dh,
  docTasks,
  sbFor,
  share,
  tdLinks,
  upNext,
} from "../../page-builder/module-detail-mock-data";

export function buildModuleScreenContext(slug: string): any {
  const md = MD[slug] ?? MD.tasks;
  const modId = slug;
  const isTasks = slug === "tasks";
  const isDocs = slug === "docs";

  const ico: Record<string, CSSProperties> = {
    today: ic("today", 14),
    tasks: ic("tasks", 14),
    projects: ic("projects", 14),
    docs: ic("docs", 14),
    team: ic("team", 14),
    search: ic("search", 14),
    plus: ic("plus", 13),
    chev: ic("chev", 12),
    check: ic("check", 12),
    bell: ic("bell", 13),
    link: ic("link", 13),
    bold: ic("bold", 13),
    italic: ic("italic", 13),
    bullets: ic("bullets", 13),
    checklist: ic("checklist", 13),
    code: ic("code", 13),
    list: ic("list", 13),
    board: ic("board", 13),
    grid: ic("grid", 13),
    dot: ic("dot", 14),
    play: ic("play", 11),
    lock: ic("lock", 13),
    globe: ic("globe", 13),
    copy: ic("copy", 13),
    arrowR: ic("arrowR", 14),
  };

  return {
    md,
    modId,
    isTasks,
    isDocs,
    ico,
    sbNav: sbFor(slug),
    sbNav2: sbFor(slug),
    sbNav3: sbFor(slug, "Today"),
    tl: buildTl(),
    tdProps: buildTdProps(),
    tdLinks,
    upNext,
    dh,
    docTasks,
    share,
    dl: dh,
    th: {
      pill: {
        padding: "2px 8px",
        borderRadius: "999px",
        fontSize: "11px",
        background: "var(--tile2)",
        color: "var(--ink2)",
      },
    },
  };
}
