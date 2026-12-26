import { MONO } from "../../landing-styles";

const frame = {
  background: "var(--tile2)",
  border: "1px solid var(--line2)",
  borderRadius: 12,
  padding: "10px 12px",
  overflow: "hidden" as const,
};

export function DocsPreview() {
  const items = [
    ["Workspace invite flow", true],
    ["Role defaults for guests", false],
  ] as const;

  return (
    <div style={{ ...frame, display: "flex", flexDirection: "column", gap: 8 }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
        }}
      >
        <span style={{ fontFamily: MONO, fontSize: 10, color: "var(--ink3)" }}>
          Docs / Onboarding
        </span>
        <span
          style={{
            fontFamily: MONO,
            fontSize: 10,
            color: "var(--cyan)",
            background: "color-mix(in oklab, var(--cyan) 14%, transparent)",
            padding: "2px 7px",
            borderRadius: 999,
            whiteSpace: "nowrap",
          }}
        >
          ↗ KYR-142
        </span>
      </div>
      <div style={{ fontSize: 13, fontWeight: 600, color: "var(--ink)" }}>
        Onboarding checklist v2
      </div>
      <div
        style={{
          fontSize: 12,
          color: "var(--ink2)",
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
        }}
      >
        New members inherit project access from their team on join.
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        {items.map(([label, done]) => (
          <div
            key={label}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 7,
              fontSize: 12,
              color: done ? "var(--ink3)" : "var(--ink2)",
            }}
          >
            <span
              style={{
                width: 12,
                height: 12,
                borderRadius: 3,
                border: `1px solid ${done ? "var(--green)" : "var(--line)"}`,
                background: done ? "var(--green)" : "transparent",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 8.5,
                color: "var(--bg)",
                fontWeight: 700,
                flexShrink: 0,
              }}
            >
              {done ? "✓" : ""}
            </span>
            <span
              style={{
                textDecoration: done ? "line-through" : "none",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function FilesPreview() {
  const files = [
    ["PDF", "var(--rose)", "checklist-v3.pdf", "4.2 MB"],
    ["ZIP", "var(--amber)", "brand-kit.zip", "18 MB"],
    ["XLSX", "var(--green)", "q4-plan.xlsx", "96 KB"],
  ] as const;

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
        gap: 8,
      }}
    >
      {files.map(([ext, color, name, size]) => (
        <div
          key={name}
          style={{
            ...frame,
            padding: "10px 10px",
            display: "flex",
            flexDirection: "column",
            gap: 8,
            minWidth: 0,
          }}
        >
          <span
            style={{
              alignSelf: "flex-start",
              fontFamily: MONO,
              fontSize: 9.5,
              fontWeight: 600,
              color,
              background: `color-mix(in oklab, ${color} 16%, transparent)`,
              padding: "2px 6px",
              borderRadius: 5,
            }}
          >
            {ext}
          </span>
          <div style={{ minWidth: 0 }}>
            <div
              style={{
                fontSize: 12,
                fontWeight: 500,
                color: "var(--ink)",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {name}
            </div>
            <div
              style={{
                fontFamily: MONO,
                fontSize: 10,
                color: "var(--ink3)",
                marginTop: 2,
              }}
            >
              {size}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function WhiteboardsPreview() {
  const nodes = ["Sign up", "Workspace", "Invite team"] as const;

  return (
    <div
      style={{
        ...frame,
        position: "relative",
        backgroundImage: "radial-gradient(var(--line) 1px, transparent 1px)",
        backgroundSize: "14px 14px",
        padding: "18px 14px",
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
      }}
    >
      {nodes.map((label, idx) => (
        <div
          key={label}
          style={{ display: "flex", alignItems: "center", gap: 10 }}
        >
          <div
            style={{
              background: "var(--tile)",
              border:
                idx === 1
                  ? "1.5px solid var(--accent)"
                  : "1px solid var(--line)",
              borderRadius: 9,
              padding: "7px 14px",
              fontSize: 12,
              fontWeight: 500,
              color: "var(--ink)",
              whiteSpace: "nowrap",
            }}
          >
            {label}
          </div>
          {idx < nodes.length - 1 ? (
            <svg
              aria-hidden="true"
              width="20"
              height="10"
              viewBox="0 0 20 10"
              fill="none"
              style={{ flexShrink: 0, color: "var(--ink3)" }}
            >
              <path
                d="M1 5h16m-4-4 4 4-4 4"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          ) : null}
        </div>
      ))}
      <span
        style={{
          position: "absolute",
          right: 12,
          bottom: 8,
          fontFamily: MONO,
          fontSize: 10,
          color: "var(--accent-ink)",
          background: "var(--accent)",
          padding: "2px 8px",
          borderRadius: 999,
        }}
      >
        Jonas
      </span>
    </div>
  );
}
