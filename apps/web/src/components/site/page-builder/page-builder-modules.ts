/* eslint-disable @typescript-eslint/no-explicit-any */
import { moduleRegistry } from "@kyren/modules";
import { GROUPS, MD, MODBY, MODS, TINT, ic } from "../site-data";

const NAME_TO_ID: Record<string, string> = Object.fromEntries(
  moduleRegistry.map((entry) => [entry.name, entry.id]),
);

const LINK_META: Record<string, { code: string; group: string; slug: string }> =
  {
    Teams: { code: "Tm", group: "Company", slug: "settings" },
    "Roles & permissions": { code: "Rl", group: "Company", slug: "settings" },
    "Audit log": { code: "Au", group: "Company", slug: "settings" },
    Mail: { code: "Ms", group: "Talk", slug: "mail" },
    Meetings: { code: "Ca", group: "Talk", slug: "calendar" },
  };
import {
  cellG,
  codeSt,
  liveChip,
  prevent,
  seg2,
  soonChip,
} from "./builder-helpers";
import type { SiteBuilderCtx } from "./builder-types";
import {
  buildTdProps,
  buildTl,
  dh,
  docTasks,
  sbFor,
  share,
  tdLinks,
  upNext,
} from "./module-detail-mock-data";

export function buildModules(ctx: SiteBuilderCtx): Record<string, any> {
  const { props: p, state: s, setS, go, isOn, ndS, lineS, rv } = ctx;

  const filt = s.filt ?? p.filter ?? "all";

  const rowFor = (x: any) => {
    const slug = NAME_TO_ID[x[0]];
    const link = Boolean(x[3] && slug);
    return {
      n: x[0],
      code: x[1],
      d: x[4],
      codeSt: codeSt(TINT[x[2]]),
      chipSt: x[3] ? liveChip : soonChip,
      chipT: x[3] ? "● Live" : "Coming",
      linkT: link ? "Details" : x[3] ? "" : "Roadmap",
      ar:
        link || !x[3]
          ? { ...ic("arrowR", 14), color: "currentColor" }
          : { display: "none" },
      go: link ? go("module", { modO: slug }) : x[3] ? prevent : go("roadmap"),
      rowSt: {
        display: "grid",
        gridTemplateColumns: "var(--mrCols)",
        alignItems: "center",
        gap: "12px 20px",
        padding: "18px 0",
        borderBottom: "1px solid var(--line2)",
        opacity: x[3] ? 1 : 0.55,
      },
      linkSt: {
        display: "var(--mlD)",
        alignItems: "center",
        gap: 6,
        justifyContent: "flex-end",
        fontSize: 14,
        color: link ? "var(--ink)" : "var(--ink2)",
        textDecoration: "none",
      },
    };
  };

  const mgroups = GROUPS.map((g: any, gi: any) => {
    const all = MODS.filter((x: any) => x[2] === g);
    const live = all.filter((x: any) => x[3]).length;
    const rows = all
      .filter((x: any) => filt === "all" || (filt === "live") === !!x[3])
      .map(rowFor);
    const k = "k" + (gi + 1);
    return {
      name: g,
      idx: "0" + (gi + 1),
      meta: `${live} modules`,
      rows,
      show: rows.length > 0,
      k,
      nd: ndS(isOn(k)),
      rvk: String(gi + 2),
      rv: rv["r" + (gi + 2)],
      br: {
        position: "absolute" as const,
        top: 38,
        left: "calc(var(--tx) - var(--px))",
        width: "calc(var(--px) - var(--tx) - 16px)",
        height: 1.5,
        ...lineS(isOn(k), "h"),
      },
    };
  });

  // module detail
  const mod = p.module ?? "tasks";
  const MDx = MD[mod] || MD.tasks;
  const lkOn = isOn("k2");
  const liveLinks = MDx.links.filter((l: any) => l[1]).length;
  const comingLinks = MDx.links.length - liveLinks;
  const md = {
    ...MDx,
    codeSt: codeSt(TINT[MDx.group], 40),
    lkMeta:
      comingLinks > 0
        ? `${liveLinks} live links · ${comingLinks} coming`
        : `${liveLinks} live links`,
  };

  const mdLinks = MDx.links.map(([n, live, t]: any) => {
    const modEntry = MODBY[n];
    const meta = LINK_META[n];
    const code = modEntry ? modEntry[1] : (meta?.code ?? "St");
    const group = modEntry ? modEntry[2] : (meta?.group ?? "Company");
    const slug = NAME_TO_ID[n] ?? meta?.slug ?? null;

    return {
      n,
      t,
      code,
      codeSt: codeSt(TINT[group]),
      chipSt: live ? liveChip : soonChip,
      chipT: live ? "● Live" : "Coming",
      go: slug ? go("module", { modO: slug }) : null,
      rowSt: {
        position: "relative" as const,
        display: "grid",
        gridTemplateColumns: "var(--lkRow)",
        alignItems: "center",
        gap: "12px 20px",
        padding: "18px 0",
        borderBottom: "1px solid var(--line2)",
        opacity: live ? 1 : 0.5,
      },
      ndSt: {
        position: "absolute" as const,
        left: -35.75,
        top: "calc(50% - 4.5px)",
        ...ndS(live && lkOn),
      },
    };
  });

  const lkLine = {
    position: "absolute" as const,
    left: 4,
    top: 20,
    bottom: 42,
    width: 1.5,
    ...lineS(lkOn, "v"),
  };

  const tl = buildTl();
  const tdProps = buildTdProps();

  const liveCount = MODS.filter((x: any) => x[3]).length;
  const comingCount = MODS.length - liveCount;
  const filtOpts: Array<[string, string]> = [
    ["all", `All ${MODS.length}`],
    ["live", `Live ${liveCount}`],
    ...(comingCount > 0
      ? [["coming", `Coming ${comingCount}`] as [string, string]]
      : []),
  ];

  return {
    filtSeg: filtOpts.map(([k, l]: any) => ({
      l,
      st: seg2(filt === k),
      go: () => setS({ filt: k }),
    })),
    mgroups,
    md,
    modId: mod,
    isTasks: mod === "tasks",
    isDocs: mod === "docs",
    mdLinks,
    lkLine,
    mdPerm: MDx.perms.map(([a, v]: any) => ({
      mod: MDx.n,
      act: a,
      cells: v.map(cellG),
    })),
    roleNames: ["Owner", "Admin", "Member", "Guest"],
    sbNav: sbFor(mod, MDx.n),
    tl,
    tdProps,
    tdLinks,
    upNext,
    dh,
    docTasks,
    share,
    tools: ["bold", "italic", "bullets", "checklist", "code", "link"].map(
      (k: any) => ic(k, 16),
    ),
  };
}
