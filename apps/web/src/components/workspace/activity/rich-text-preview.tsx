"use client";

import type { ReactNode } from "react";
import { cn } from "@kyren/ui/lib/utils";

const RICH_TEXT_FIELDS = new Set(["description", "body", "content", "notes"]);
const HAS_HTML_RE = /<\/?[a-z][\s\S]*>/i;
const HAS_MARKDOWN_RE =
  /(^|\n)\s{0,3}(#{1,6}\s|[-*+]\s|\d+\.\s|>\s|```)|(\*\*[^*]+\*\*)|(`[^`]+`)/;

export function isRichTextChange(change: {
  field: string;
  from: string | null;
  to: string | null;
}): boolean {
  if (RICH_TEXT_FIELDS.has(change.field)) return true;
  const combined = `${change.from ?? ""}\n${change.to ?? ""}`;
  return (
    HAS_HTML_RE.test(combined) ||
    HAS_MARKDOWN_RE.test(combined) ||
    combined.includes("\n")
  );
}

function htmlNodeToMarkdown(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent ?? "";
  }
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return "";
  }

  const el = node as Element;
  const tag = el.tagName.toLowerCase();

  if (tag === "br") return "\n";

  const childText = Array.from(el.childNodes).map(htmlNodeToMarkdown).join("");

  switch (tag) {
    case "strong":
    case "b":
      return childText.trim() ? `**${childText.trim()}**` : "";
    case "em":
    case "i":
      return childText.trim() ? `*${childText.trim()}*` : "";
    case "s":
    case "del":
      return childText.trim() ? `~~${childText.trim()}~~` : "";
    case "code":
      if (el.parentElement?.tagName.toLowerCase() === "pre") return childText;
      return childText ? `\`${childText}\`` : "";
    case "pre":
      return `\n\`\`\`\n${childText.replace(/^\n+|\n+$/g, "")}\n\`\`\`\n`;
    case "a": {
      const href = el.getAttribute("href") ?? "";
      return href ? `[${childText || href}](${href})` : childText;
    }
    case "h1":
      return `\n# ${childText.trim()}\n`;
    case "h2":
      return `\n## ${childText.trim()}\n`;
    case "h3":
      return `\n### ${childText.trim()}\n`;
    case "h4":
    case "h5":
    case "h6":
      return `\n#### ${childText.trim()}\n`;
    case "blockquote":
      return `\n${childText
        .trim()
        .split("\n")
        .map((line) => `> ${line}`)
        .join("\n")}\n`;
    case "ul":
      return `\n${Array.from(el.children)
        .filter((c) => c.tagName.toLowerCase() === "li")
        .map((li) => `- ${htmlNodeToMarkdown(li).trim()}`)
        .join("\n")}\n`;
    case "ol":
      return `\n${Array.from(el.children)
        .filter((c) => c.tagName.toLowerCase() === "li")
        .map((li, idx) => `${idx + 1}. ${htmlNodeToMarkdown(li).trim()}`)
        .join("\n")}\n`;
    case "li": {
      const checked = el.getAttribute("data-checked");
      if (checked === "true") return `[x] ${childText.trim()}`;
      if (checked === "false") return `[ ] ${childText.trim()}`;
      return childText.trim();
    }
    case "p":
    case "div":
      return childText.trim() ? `\n${childText.trim()}\n` : "";
    default:
      return childText;
  }
}

export function toMarkdownText(raw: string): string {
  if (!HAS_HTML_RE.test(raw)) return raw.trim();

  if (typeof DOMParser !== "undefined") {
    const doc = new DOMParser().parseFromString(raw, "text/html");
    return Array.from(doc.body.childNodes)
      .map(htmlNodeToMarkdown)
      .join("")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  return raw
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6]|blockquote|pre)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&#x27;/gi, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function renderInline(text: string): ReactNode[] {
  const tokens: ReactNode[] = [];
  const pattern =
    /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|~~[^~]+~~|\[[^\]]+\]\(([^)]+)\))/g;
  let lastIndex = 0;
  let key = 0;

  for (const match of text.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > lastIndex) {
      tokens.push(text.slice(lastIndex, index));
    }

    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      tokens.push(
        <strong key={key++} className="font-semibold text-ink">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      tokens.push(
        <em key={key++} className="italic">
          {token.slice(1, -1)}
        </em>,
      );
    } else if (token.startsWith("`") && token.endsWith("`")) {
      tokens.push(
        <code
          key={key++}
          className="rounded border border-hairline bg-surface px-1 py-px font-mono text-[11px] text-ink"
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith("~~") && token.endsWith("~~")) {
      tokens.push(
        <del key={key++} className="line-through">
          {token.slice(2, -2)}
        </del>,
      );
    } else if (token.startsWith("[")) {
      const labelMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (labelMatch) {
        const [, label, href] = labelMatch;
        const safeHref =
          href && /^(https?:\/\/|\/)/i.test(href) ? href : undefined;
        tokens.push(
          safeHref ? (
            <a
              key={key++}
              href={safeHref}
              target={safeHref.startsWith("http") ? "_blank" : undefined}
              rel={
                safeHref.startsWith("http") ? "noopener noreferrer" : undefined
              }
              className="text-signal underline underline-offset-2"
            >
              {label}
            </a>
          ) : (
            <span key={key++}>{label}</span>
          ),
        );
      }
    }

    lastIndex = index + token.length;
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }

  return tokens;
}

export function RichTextPreview({
  value,
  muted = false,
  className,
}: {
  value: string | null | undefined;
  muted?: boolean;
  className?: string;
}) {
  if (!value || !value.trim()) {
    return <span className="text-xs italic text-ink-3">Cleared</span>;
  }

  const markdown = toMarkdownText(value);
  if (!markdown) {
    return <span className="text-xs italic text-ink-3">Cleared</span>;
  }

  const lines = markdown.split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  let blockKey = 0;

  while (i < lines.length) {
    const line = lines[i] ?? "";
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    if (trimmed.startsWith("```")) {
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !(lines[i] ?? "").trim().startsWith("```")) {
        codeLines.push(lines[i] ?? "");
        i += 1;
      }
      i += 1;
      blocks.push(
        <pre
          key={blockKey++}
          className="overflow-x-auto rounded-md border border-hairline bg-surface px-2.5 py-2 font-mono text-[11px] text-ink"
        >
          <code>{codeLines.join("\n")}</code>
        </pre>,
      );
      continue;
    }

    const headingMatch = /^(#{1,6})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      blocks.push(
        <p key={blockKey++} className="text-[13px] font-semibold text-ink">
          {renderInline(headingMatch[2] ?? "")}
        </p>,
      );
      i += 1;
      continue;
    }

    if (trimmed.startsWith("> ")) {
      const quoteLines: string[] = [];
      while (i < lines.length && (lines[i] ?? "").trim().startsWith("> ")) {
        quoteLines.push((lines[i] ?? "").trim().slice(2));
        i += 1;
      }
      blocks.push(
        <blockquote
          key={blockKey++}
          className="border-l-2 border-hairline-strong pl-3 text-ink-2 italic"
        >
          {renderInline(quoteLines.join(" "))}
        </blockquote>,
      );
      continue;
    }

    if (/^[-*+]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*+]\s+/.test((lines[i] ?? "").trim())) {
        items.push((lines[i] ?? "").trim().replace(/^[-*+]\s+/, ""));
        i += 1;
      }
      blocks.push(
        <ul key={blockKey++} className="list-disc space-y-0.5 pl-4">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test((lines[i] ?? "").trim())) {
        items.push((lines[i] ?? "").trim().replace(/^\d+\.\s+/, ""));
        i += 1;
      }
      blocks.push(
        <ol key={blockKey++} className="list-decimal space-y-0.5 pl-4">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ol>,
      );
      continue;
    }

    const paraLines: string[] = [trimmed];
    i += 1;
    while (
      i < lines.length &&
      (lines[i] ?? "").trim() &&
      !/^(#{1,6}\s|[-*+]\s|\d+\.\s|>\s|```)/.test((lines[i] ?? "").trim())
    ) {
      paraLines.push((lines[i] ?? "").trim());
      i += 1;
    }

    blocks.push(
      <p key={blockKey++} className="leading-5">
        {renderInline(paraLines.join(" "))}
      </p>,
    );
  }

  return (
    <div
      className={cn(
        "flex flex-col gap-1.5 text-[13px] break-words",
        muted ? "text-ink-3" : "text-ink-2",
        className,
      )}
    >
      {blocks}
    </div>
  );
}
