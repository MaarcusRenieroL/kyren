"use client";

import { Fragment } from "react";

type TokenKind =
  | "comment"
  | "string"
  | "keyword"
  | "flag"
  | "command"
  | "default";

interface Token {
  kind: TokenKind;
  text: string;
}

const TOKEN_CLASS: Record<TokenKind, string> = {
  comment: "text-[var(--ink3)] italic",
  string: "text-[var(--green)]",
  keyword: "text-[var(--accent)] font-medium",
  flag: "text-[var(--amber)]",
  command: "text-[var(--cyan)]",
  default: "text-[var(--ink)]",
};

const BASH_COMMANDS = new Set([
  "curl",
  "docker",
  "pnpm",
  "npm",
  "npx",
  "openssl",
  "caddy",
  "age",
  "rclone",
  "git",
  "cd",
  "ls",
  "cat",
  "echo",
  "export",
  "mkdir",
  "cp",
  "chmod",
  "chown",
  "systemctl",
  "ufw",
  "psql",
  "node",
  "tsx",
]);

const HTTP_METHODS = new Set(["GET", "POST", "PATCH", "DELETE", "PUT", "HEAD"]);

const TS_KEYWORDS = new Set([
  "import",
  "export",
  "from",
  "const",
  "let",
  "var",
  "function",
  "async",
  "await",
  "return",
  "if",
  "else",
  "for",
  "of",
  "in",
  "try",
  "catch",
  "throw",
  "new",
  "type",
  "interface",
  "true",
  "false",
  "null",
  "undefined",
]);

function tokenizeBashLine(line: string): Token[] {
  const trimmed = line.trimStart();
  if (trimmed.startsWith("#")) {
    return [{ kind: "comment", text: line }];
  }

  const tokens: Token[] = [];
  const regex =
    /("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\$\{?[A-Za-z_][A-Za-z0-9_]*\}?|--?[A-Za-z0-9][A-Za-z0-9_-]*|\b(?:GET|POST|PATCH|DELETE|PUT|HEAD)\b|#.*$|[A-Za-z0-9_./:-]+|\s+|[^\s])/g;

  let isFirstWord = true;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(line)) !== null) {
    const text = match[0];
    if (/^\s+$/.test(text)) {
      tokens.push({ kind: "default", text });
      continue;
    }

    if (text.startsWith("#")) {
      tokens.push({ kind: "comment", text });
    } else if (text.startsWith('"') || text.startsWith("'")) {
      tokens.push({ kind: "string", text });
    } else if (text.startsWith("$")) {
      tokens.push({ kind: "flag", text });
    } else if (text.startsWith("-") && text.length > 1) {
      tokens.push({ kind: "flag", text });
    } else if (HTTP_METHODS.has(text)) {
      tokens.push({ kind: "keyword", text });
    } else if (isFirstWord && BASH_COMMANDS.has(text)) {
      tokens.push({ kind: "command", text });
    } else {
      tokens.push({ kind: "default", text });
    }

    if (text !== "\\") {
      isFirstWord = false;
    }
  }

  return tokens;
}

function tokenizeTsLikeLine(line: string, isJson: boolean): Token[] {
  const trimmed = line.trimStart();
  if (
    !isJson &&
    (trimmed.startsWith("//") ||
      trimmed.startsWith("/*") ||
      trimmed.startsWith("*"))
  ) {
    return [{ kind: "comment", text: line }];
  }

  const tokens: Token[] = [];
  const regex =
    /(\/\/.*$|`(?:\\.|[^`\\])*`|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b\d+(?:\.\d+)?\b|\b[A-Za-z_$][A-Za-z0-9_$]*\b(?=\s*:)|\b(?:import|export|from|const|let|var|function|async|await|return|if|else|for|of|in|try|catch|throw|new|type|interface|true|false|null|undefined)\b|\s+|[^\s])/g;

  let match: RegExpExecArray | null;
  while ((match = regex.exec(line)) !== null) {
    const text = match[0];
    if (/^\s+$/.test(text)) {
      tokens.push({ kind: "default", text });
    } else if (!isJson && text.startsWith("//")) {
      tokens.push({ kind: "comment", text });
    } else if (
      text.startsWith('"') ||
      text.startsWith("'") ||
      text.startsWith("`")
    ) {
      const nextChar = line[match.index + text.length];
      if (isJson && nextChar === ":") {
        tokens.push({ kind: "command", text });
      } else {
        tokens.push({ kind: "string", text });
      }
    } else if (/^\d/.test(text)) {
      tokens.push({ kind: "flag", text });
    } else if (TS_KEYWORDS.has(text)) {
      tokens.push({ kind: "keyword", text });
    } else if (
      !isJson &&
      /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(text) &&
      line.slice(match.index + text.length).match(/^\s*:/)
    ) {
      tokens.push({ kind: "command", text });
    } else {
      tokens.push({ kind: "default", text });
    }
  }

  return tokens;
}

function tokenizeLine(line: string, language: string): Token[] {
  const lang = language.toLowerCase();
  if (lang === "bash" || lang === "sh" || lang === "shell" || lang === "zsh") {
    return tokenizeBashLine(line);
  }
  if (
    lang === "ts" ||
    lang === "tsx" ||
    lang === "js" ||
    lang === "jsx" ||
    lang === "typescript" ||
    lang === "javascript"
  ) {
    return tokenizeTsLikeLine(line, false);
  }
  if (lang === "json") {
    return tokenizeTsLikeLine(line, true);
  }
  return [{ kind: "default", text: line }];
}

export function DocsCodeHighlight({
  code,
  language,
  showLineNumbers,
  compact = false,
}: {
  code: string;
  language: string;
  showLineNumbers?: boolean;
  compact?: boolean;
}) {
  const lines = code.replace(/\n$/, "").split("\n");
  const withNumbers = showLineNumbers ?? lines.length >= 2;

  return (
    <pre
      className={`k-mono overflow-x-auto text-xs leading-relaxed text-[var(--ink)] ${
        compact ? "px-3.5 py-2.5" : "p-4"
      }`}
    >
      <code className="block min-w-max">
        {lines.map((line, idx) => {
          const tokens = tokenizeLine(line, language);
          return (
            <span key={idx} className="flex">
              {withNumbers ? (
                <span
                  aria-hidden="true"
                  className="mr-4 inline-block w-6 shrink-0 text-right text-[11px] text-[var(--ink3)]/60 select-none"
                >
                  {idx + 1}
                </span>
              ) : null}
              <span className="flex-1 whitespace-pre">
                {tokens.length === 0
                  ? " "
                  : tokens.map((tok, tIdx) => (
                      <Fragment key={tIdx}>
                        {tok.kind === "default" ? (
                          tok.text
                        ) : (
                          <span className={TOKEN_CLASS[tok.kind]}>
                            {tok.text}
                          </span>
                        )}
                      </Fragment>
                    ))}
              </span>
            </span>
          );
        })}
      </code>
    </pre>
  );
}
