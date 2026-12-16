export function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function formatBoldAndItalic(text: string) {
  return text
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>");
}

export function renderInlineMarkdown(value: string) {
  return escapeHtml(value)
    .split(/(`[^`]+`)/)
    .map((part) => {
      if (part.length > 2 && part.startsWith("`") && part.endsWith("`")) {
        return `<code>${part.slice(1, -1)}</code>`;
      }

      const links: Array<{ label: string; href: string }> = [];
      const withPlaceholders = part.replace(
        /\[([^\]]+)\]\(((?:https?:\/\/|mailto:|\/)(?:[^\s()]+|\([^\s()]*\))+)\)/g,
        (_match, label: string, href: string) => {
          const idx = links.length;
          links.push({ label, href });
          return `\u0000LINK${idx}\u0000`;
        },
      );

      const formatted = formatBoldAndItalic(withPlaceholders);

      return formatted.replace(/\u0000LINK(\d+)\u0000/g, (_match, rawIdx) => {
        const entry = links[Number(rawIdx)];
        if (!entry) return "";
        return `<a href="${entry.href}" class="mention-link">${formatBoldAndItalic(entry.label)}</a>`;
      });
    })
    .join("");
}

export function parseMarkdownTableRow(line: string) {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

export function isMarkdownTableSeparator(line: string) {
  const cells = parseMarkdownTableRow(line);

  return (
    line.trim().startsWith("|") &&
    cells.length > 0 &&
    cells.every((cell) => /^:?-{3,}:?$/.test(cell))
  );
}

export function markdownToHtml(markdown: string) {
  const lines = markdown.split("\n");
  const html: string[] = [];
  let codeLines: string[] = [];
  let isCodeBlock = false;
  let openList: "ul" | "ol" | "taskList" | null = null;

  const closeList = () => {
    if (!openList) return;
    html.push(openList === "ol" ? "</ol>" : "</ul>");
    openList = null;
  };

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? "";

    if (line.startsWith("```")) {
      closeList();
      if (isCodeBlock) {
        html.push(
          `<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`,
        );
        codeLines = [];
      }

      isCodeBlock = !isCodeBlock;
      continue;
    }

    if (isCodeBlock) {
      codeLines.push(line);
      continue;
    }

    if (
      line.trim().startsWith("|") &&
      lines[index + 1] &&
      isMarkdownTableSeparator(lines[index + 1] ?? "")
    ) {
      closeList();
      const headers = parseMarkdownTableRow(line);
      const rows: string[][] = [];
      index += 2;

      while (lines[index]?.trim().startsWith("|")) {
        rows.push(parseMarkdownTableRow(lines[index] ?? ""));
        index += 1;
      }

      index -= 1;
      html.push(
        `<table><tbody><tr>${headers
          .map((header) => `<th>${renderInlineMarkdown(header)}</th>`)
          .join("")}</tr>${rows
          .map((row) => {
            return `<tr>${headers
              .map((_, cellIndex) => {
                return `<td>${renderInlineMarkdown(row[cellIndex] ?? "")}</td>`;
              })
              .join("")}</tr>`;
          })
          .join("")}</tbody></table>`,
      );
      continue;
    }

    if (/^(?:---+|\*\*\*+|___+)\s*$/.test(line.trim())) {
      closeList();
      html.push("<hr />");
      continue;
    }

    const headingMatch = /^(#{1,6})\s+(.*)$/.exec(line);
    if (headingMatch) {
      closeList();
      const level = headingMatch[1]!.length;
      html.push(
        `<h${level}>${renderInlineMarkdown(headingMatch[2] ?? "")}</h${level}>`,
      );
      continue;
    }

    if (line.startsWith("> ")) {
      closeList();
      html.push(
        `<blockquote><p>${renderInlineMarkdown(line.slice(2))}</p></blockquote>`,
      );
      continue;
    }

    const task = /^- \[([ xX])\] /.exec(line);

    if (task) {
      const checked = task[1] !== " ";
      if (openList !== "taskList") {
        closeList();
        html.push('<ul data-type="taskList">');
        openList = "taskList";
      }
      html.push(
        `<li data-type="taskItem" data-checked="${checked}"><label><input type="checkbox"${checked ? " checked" : ""}><span></span></label><div><p>${renderInlineMarkdown(
          line.slice(6),
        )}</p></div></li>`,
      );
      continue;
    }

    if (line.startsWith("- ")) {
      if (openList !== "ul") {
        closeList();
        html.push("<ul>");
        openList = "ul";
      }
      html.push(`<li><p>${renderInlineMarkdown(line.slice(2))}</p></li>`);
      continue;
    }

    const ordered = /^\d+\.\s+(.*)$/.exec(line);
    if (ordered) {
      if (openList !== "ol") {
        closeList();
        html.push("<ol>");
        openList = "ol";
      }
      html.push(`<li><p>${renderInlineMarkdown(ordered[1] ?? "")}</p></li>`);
      continue;
    }

    if (!line.trim()) {
      closeList();
      continue;
    }

    closeList();
    html.push(`<p>${renderInlineMarkdown(line)}</p>`);
  }

  closeList();

  if (isCodeBlock && codeLines.length) {
    html.push(`<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
  }

  return html.join("");
}
