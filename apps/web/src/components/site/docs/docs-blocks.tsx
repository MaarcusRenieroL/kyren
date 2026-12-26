"use client";

import { useState } from "react";
import Link from "next/link";
import { Badge } from "@kyren/ui/shadcn/badge";
import { Button } from "@kyren/ui/shadcn/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@kyren/ui/shadcn/table";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  Copy,
  Info,
  Lightbulb,
  ShieldCheck,
} from "lucide-react";
import { DocsCodeHighlight } from "./docs-code-highlight";
import { DocsMediaStage } from "./docs-media-stage";
import type { DocBlock } from "./types";

const PERM_LABEL: Record<
  number,
  { label: string; tone: string; pill: string }
> = {
  2: {
    label: "Full",
    tone: "text-[var(--green)]",
    pill: "bg-[var(--mint)] text-[var(--green)]",
  },
  1: {
    label: "Own",
    tone: "text-[var(--accent)]",
    pill: "bg-[var(--sky)] text-[var(--accent)]",
  },
  3: {
    label: "Shared",
    tone: "text-[var(--amber)]",
    pill: "bg-[var(--peach)] text-[var(--amber)]",
  },
  0: {
    label: "None",
    tone: "text-[var(--ink3)]",
    pill: "bg-[var(--tile2)] text-[var(--ink3)]",
  },
};

const ROLE_COLUMNS = ["Owner", "Admin", "Member", "Guest"] as const;

function CodeBlock({
  title,
  tabs,
}: {
  title?: string;
  tabs: Array<{ label: string; language: string; code: string }>;
}) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [copied, setCopied] = useState(false);
  const current = tabs[activeIdx] ?? tabs[0]!;

  const handleCopy = () => {
    void navigator.clipboard?.writeText(current.code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <div
      className="my-5 overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--tile2)]"
      style={{ boxShadow: "var(--shadow)" }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--tile)] px-3 py-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {title ? (
            <span className="mr-2 text-xs font-medium text-[var(--ink2)]">
              {title}
            </span>
          ) : null}
          {tabs.map((tab, idx) => {
            const active = idx === activeIdx;
            return (
              <button
                key={tab.label}
                type="button"
                onClick={() => setActiveIdx(idx)}
                className={`k-mono rounded-md px-2 py-1 text-[11px] transition-colors ${
                  active
                    ? "bg-[var(--ink)] text-[var(--bg)]"
                    : "text-[var(--ink2)] hover:text-[var(--ink)]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <span className="k-mono rounded bg-[var(--tile2)] px-1.5 py-0.5 text-[10px] text-[var(--ink3)] uppercase">
            {current.language}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={handleCopy}
            aria-label="Copy code snippet"
            className="h-7 gap-1.5 px-2 text-xs text-[var(--ink2)]"
          >
            {copied ? (
              <>
                <Check
                  className="size-3.5 text-[var(--green)]"
                  aria-hidden="true"
                />
                Copied
              </>
            ) : (
              <>
                <Copy className="size-3.5" aria-hidden="true" />
                Copy
              </>
            )}
          </Button>
        </div>
      </div>

      <DocsCodeHighlight code={current.code} language={current.language} />
    </div>
  );
}

function StepCodeSnippet({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    void navigator.clipboard?.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    });
  };

  return (
    <div className="relative mt-2.5 overflow-hidden rounded-lg border border-[var(--line)] bg-[var(--tile2)]">
      <Button
        type="button"
        variant="ghost"
        size="xs"
        onClick={handleCopy}
        aria-label="Copy step code"
        className="absolute top-1.5 right-1.5 h-6 gap-1 px-1.5 text-[11px] text-[var(--ink2)]"
      >
        {copied ? (
          <Check className="size-3 text-[var(--green)]" aria-hidden="true" />
        ) : (
          <Copy className="size-3" aria-hidden="true" />
        )}
      </Button>
      <DocsCodeHighlight
        code={code}
        language="bash"
        compact
        showLineNumbers={false}
      />
    </div>
  );
}

function CalloutBlock({
  variant,
  title,
  body,
}: {
  variant: "note" | "tip" | "warning" | "security";
  title: string;
  body: string;
}) {
  const styles = {
    note: {
      border: "border-[var(--line)] border-l-[3px] border-l-[var(--ink3)]",
      bg: "bg-[var(--tile)]",
      iconWrap: "bg-[var(--tile2)] text-[var(--ink2)]",
      Icon: Info,
    },
    tip: {
      border:
        "border-[var(--accent-border)] border-l-[3px] border-l-[var(--accent)]",
      bg: "bg-[var(--tile)]",
      iconWrap: "bg-[var(--accent-soft)] text-[var(--accent)]",
      Icon: Lightbulb,
    },
    warning: {
      border: "border-[var(--amber)]/40 border-l-[3px] border-l-[var(--amber)]",
      bg: "bg-[var(--tile)]",
      iconWrap: "bg-[var(--peach)] text-[var(--amber)]",
      Icon: AlertTriangle,
    },
    security: {
      border: "border-[var(--green)]/40 border-l-[3px] border-l-[var(--green)]",
      bg: "bg-[var(--tile)]",
      iconWrap: "bg-[var(--mint)] text-[var(--green)]",
      Icon: ShieldCheck,
    },
  }[variant];

  const Icon = styles.Icon;

  return (
    <div
      className={`my-5 flex gap-3.5 rounded-xl border p-4 ${styles.border} ${styles.bg}`}
    >
      <span
        className={`flex size-7 shrink-0 items-center justify-center rounded-lg ${styles.iconWrap}`}
      >
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <div className="text-sm font-semibold text-[var(--ink)]">{title}</div>
        <p className="mt-1 text-sm leading-relaxed text-[var(--ink2)]">
          {body}
        </p>
      </div>
    </div>
  );
}

function AccordionBlock({
  items,
}: {
  items: Array<{ question: string; answer: string }>;
}) {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <div className="my-5 divide-y divide-[var(--line)] overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--tile)]">
      {items.map((item, idx) => {
        const open = openIdx === idx;
        return (
          <div key={item.question}>
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setOpenIdx(open ? null : idx)}
              className="flex w-full items-center justify-between gap-4 px-4 py-3.5 text-left text-sm font-medium text-[var(--ink)] hover:bg-[var(--tile2)]"
            >
              <span>{item.question}</span>
              <ChevronDown
                className={`size-4 shrink-0 text-[var(--ink3)] transition-transform ${
                  open ? "rotate-180" : ""
                }`}
                aria-hidden="true"
              />
            </button>
            {open ? (
              <div className="border-t border-[var(--line)] bg-[var(--bg)] px-4 py-3 text-sm leading-relaxed text-[var(--ink2)]">
                {item.answer}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

export function DocsBlocks({ blocks }: { blocks: DocBlock[] }) {
  return (
    <div className="space-y-4">
      {blocks.map((block, index) => {
        switch (block.type) {
          case "paragraph":
            return (
              <p
                key={index}
                className="text-[15px] leading-relaxed text-[var(--ink2)]"
              >
                {block.text}
              </p>
            );

          case "list": {
            const Tag = block.ordered ? "ol" : "ul";
            return (
              <Tag
                key={index}
                className={`space-y-2.5 pl-5 text-[15px] leading-relaxed text-[var(--ink2)] ${
                  block.ordered ? "list-decimal" : "list-disc"
                }`}
              >
                {block.items.map((item, i) => (
                  <li key={i}>
                    {item.title ? (
                      <strong className="font-semibold text-[var(--ink)]">
                        {item.title}:{" "}
                      </strong>
                    ) : null}
                    {item.body}
                  </li>
                ))}
              </Tag>
            );
          }

          case "callout":
            return (
              <CalloutBlock
                key={index}
                variant={block.variant}
                title={block.title}
                body={block.body}
              />
            );

          case "steps":
            return (
              <ol key={index} className="relative my-5 space-y-3.5">
                {block.items.map((step, i) => (
                  <li
                    key={step.title}
                    className="relative flex gap-4 rounded-xl border border-[var(--line)] bg-[var(--tile)] p-4 transition-colors hover:border-[var(--line-strong)]"
                  >
                    <div className="relative flex flex-col items-center">
                      <span className="k-mono flex size-6 shrink-0 items-center justify-center rounded-full bg-[var(--ink)] text-xs font-semibold text-[var(--bg)]">
                        {i + 1}
                      </span>
                      {i < block.items.length - 1 ? (
                        <span
                          aria-hidden="true"
                          className="mt-2 w-px flex-1 bg-[var(--line)]"
                        />
                      ) : null}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-[var(--ink)]">
                        {step.title}
                      </div>
                      <p className="mt-1 text-sm leading-relaxed text-[var(--ink2)]">
                        {step.body}
                      </p>
                      {step.code ? <StepCodeSnippet code={step.code} /> : null}
                      {step.note ? (
                        <p className="mt-2 text-xs text-[var(--ink3)]">
                          {step.note}
                        </p>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ol>
            );

          case "code":
            return (
              <CodeBlock key={index} title={block.title} tabs={block.tabs} />
            );

          case "table":
            return (
              <div
                key={index}
                className="my-5 overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--tile)]"
              >
                {block.caption ? (
                  <div className="border-b border-[var(--line)] bg-[var(--tile2)] px-4 py-2 text-xs font-medium text-[var(--ink2)]">
                    {block.caption}
                  </div>
                ) : null}
                <Table>
                  <TableHeader>
                    <TableRow className="border-[var(--line)] hover:bg-transparent">
                      {block.headers.map((h) => (
                        <TableHead
                          key={h}
                          className="text-xs font-semibold text-[var(--ink)]"
                        >
                          {h}
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {block.rows.map((row, rIdx) => (
                      <TableRow key={rIdx} className="border-[var(--line)]">
                        {row.map((cell, cIdx) => (
                          <TableCell
                            key={cIdx}
                            className={`text-sm ${
                              cIdx === 0
                                ? "font-medium text-[var(--ink)]"
                                : "text-[var(--ink2)]"
                            }`}
                          >
                            {cell}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            );

          case "permissions":
            return (
              <div
                key={index}
                className="my-5 overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--tile)]"
              >
                <Table>
                  <TableHeader>
                    <TableRow className="border-[var(--line)] hover:bg-transparent">
                      <TableHead className="text-xs font-semibold text-[var(--ink)]">
                        Action
                      </TableHead>
                      {ROLE_COLUMNS.map((role) => (
                        <TableHead
                          key={role}
                          className="text-center text-xs font-semibold text-[var(--ink)]"
                        >
                          {role}
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {block.rows.map((row) => (
                      <TableRow
                        key={row.action}
                        className="border-[var(--line)]"
                      >
                        <TableCell className="text-sm font-medium text-[var(--ink)]">
                          <div>{row.action}</div>
                          {row.note ? (
                            <div className="mt-0.5 text-xs font-normal text-[var(--ink3)]">
                              {row.note}
                            </div>
                          ) : null}
                        </TableCell>
                        {row.levels.map((level, lIdx) => {
                          const meta = PERM_LABEL[level] ?? PERM_LABEL[0]!;
                          return (
                            <TableCell key={lIdx} className="text-center">
                              <span
                                className={`k-mono inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${meta.pill}`}
                              >
                                {meta.label}
                              </span>
                            </TableCell>
                          );
                        })}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            );

          case "shortcuts":
            return (
              <div
                key={index}
                className="my-5 overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--tile)]"
              >
                <Table>
                  <TableHeader>
                    <TableRow className="border-[var(--line)] hover:bg-transparent">
                      <TableHead className="text-xs font-semibold text-[var(--ink)]">
                        Shortcut
                      </TableHead>
                      <TableHead className="text-xs font-semibold text-[var(--ink)]">
                        Action
                      </TableHead>
                      <TableHead className="text-xs font-semibold text-[var(--ink)]">
                        Scope
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {block.items.map((item, i) => (
                      <TableRow key={i} className="border-[var(--line)]">
                        <TableCell>
                          <div className="flex flex-wrap items-center gap-1">
                            {item.keys.map((k, kIdx) => (
                              <kbd
                                key={kIdx}
                                className="k-mono rounded border border-[var(--line)] bg-[var(--tile2)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--ink)]"
                              >
                                {k}
                              </kbd>
                            ))}
                          </div>
                        </TableCell>
                        <TableCell className="text-sm text-[var(--ink)]">
                          {item.action}
                        </TableCell>
                        <TableCell className="k-mono text-xs text-[var(--ink3)]">
                          {item.scope ?? "Module"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            );

          case "accordion":
            return <AccordionBlock key={index} items={block.items} />;

          case "links":
            return (
              <div key={index} className="my-5 grid gap-3 sm:grid-cols-2">
                {block.items.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="group rounded-xl border border-[var(--line)] bg-[var(--tile)] p-4 no-underline transition-all hover:-translate-y-0.5 hover:border-[var(--accent-border)] hover:shadow-[var(--shadow)]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[var(--ink)] group-hover:text-[var(--accent)]">
                        {item.label}
                      </span>
                      {item.badge ? (
                        <Badge variant="outline" className="text-[11px]">
                          {item.badge}
                        </Badge>
                      ) : (
                        <ArrowRight
                          className="size-3.5 text-[var(--ink3)] transition-transform group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink2)]">
                      {item.description}
                    </p>
                  </Link>
                ))}
              </div>
            );

          case "video":
            return <DocsMediaStage key={index} video={block.video} />;
        }
      })}
    </div>
  );
}
