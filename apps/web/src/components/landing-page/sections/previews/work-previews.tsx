import { MONO } from "../../landing-styles";

const frame = {
  background: "var(--tile2)",
  border: "1px solid var(--line2)",
  borderRadius: 12,
  padding: "10px 12px",
  overflow: "hidden" as const,
};

const pill = (color: string) => ({
  fontFamily: MONO,
  fontSize: 10,
  color,
  background: `color-mix(in oklab, ${color} 15%, transparent)`,
  padding: "2px 7px",
  borderRadius: 999,
  whiteSpace: "nowrap" as const,
  flexShrink: 0,
});

export function ProjectsPreview() {
  const rows = [
    ["Onboarding v2", "12 tasks", "In progress", "var(--amber)", 75],
    ["Docs permissions", "8 tasks", "In review", "var(--cyan)", 90],
    ["Roles migration", "6 tasks", "Done", "var(--green)", 100],
  ] as const;

  return (
    <div style={{ ...frame, padding: "4px 12px" }}>
      {rows.map(([name, count, status, color, pct], idx) => (
        <div
          key={name}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "8px 0",
            borderTop: idx > 0 ? "1px solid var(--line2)" : "none",
            fontSize: 12.5,
          }}
        >
          <span
            style={{
              flex: 1,
              minWidth: 0,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
              color: "var(--ink)",
            }}
          >
            {name}
          </span>
          <span
            style={{
              width: 36,
              height: 4,
              borderRadius: 99,
              background: "var(--line)",
              overflow: "hidden",
              flexShrink: 0,
            }}
          >
            <span
              style={{
                display: "block",
                width: `${pct}%`,
                height: "100%",
                background: color,
                borderRadius: 99,
              }}
            />
          </span>
          <span
            style={{
              fontFamily: MONO,
              fontSize: 10.5,
              color: "var(--ink3)",
              whiteSpace: "nowrap",
              flexShrink: 0,
            }}
          >
            {count}
          </span>
          <span style={pill(color)}>{status}</span>
        </div>
      ))}
    </div>
  );
}

export function TasksPreview() {
  const rows = [
    ["KYR-142", "Onboarding checklist", "MO", "var(--amber)", false],
    ["KYR-138", "Roles migration", "JL", "var(--cyan)", false],
    ["KYR-131", "Docs share settings", "PS", "var(--green)", true],
  ] as const;

  return (
    <div style={{ ...frame, padding: "4px 12px" }}>
      {rows.map(([key, title, initials, color, done], idx) => (
        <div
          key={key}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "8px 0",
            borderTop: idx > 0 ? "1px solid var(--line2)" : "none",
            fontSize: 12.5,
          }}
        >
          <span
            aria-hidden="true"
            style={{
              width: 13,
              height: 13,
              borderRadius: 99,
              border: `1.5px solid ${color}`,
              background: done ? color : "transparent",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
              fontSize: 9,
              color: "var(--bg)",
              fontWeight: 700,
            }}
          >
            {done ? "✓" : ""}
          </span>
          <span
            style={{
              fontFamily: MONO,
              fontSize: 10.5,
              color: "var(--ink3)",
              whiteSpace: "nowrap",
              flexShrink: 0,
            }}
          >
            {key}
          </span>
          <span
            style={{
              flex: 1,
              minWidth: 0,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
              color: done ? "var(--ink3)" : "var(--ink)",
              textDecoration: done ? "line-through" : "none",
            }}
          >
            {title}
          </span>
          <span
            style={{
              width: 20,
              height: 20,
              borderRadius: 99,
              background: "var(--chip-bg)",
              border: "1px solid var(--line)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: MONO,
              fontSize: 9,
              color: "var(--ink2)",
              flexShrink: 0,
            }}
          >
            {initials}
          </span>
        </div>
      ))}
    </div>
  );
}

export function DashboardPreview() {
  const stats = [
    ["26", "Active", "var(--cyan)"],
    ["94%", "On-time", "var(--amber)"],
    ["18", "Done", "var(--green)"],
  ] as const;
  const bars = [38, 52, 46, 68, 84, 72, 95];

  return (
    <div
      style={{
        ...frame,
        display: "flex",
        flexWrap: "wrap",
        gap: 12,
        alignItems: "stretch",
      }}
    >
      <div
        style={{
          flex: "1 1 210px",
          display: "grid",
          gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
          gap: 8,
          minWidth: 0,
        }}
      >
        {stats.map(([val, label, color]) => (
          <div
            key={label}
            style={{
              background: "var(--tile)",
              border: "1px solid var(--line2)",
              borderRadius: 9,
              padding: "8px 10px",
              display: "flex",
              flexDirection: "column",
              gap: 3,
              minWidth: 0,
            }}
          >
            <span
              style={{
                fontFamily: MONO,
                fontSize: 16,
                fontWeight: 600,
                color,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {val}
            </span>
            <span
              style={{
                fontFamily: MONO,
                fontSize: 10,
                color: "var(--ink3)",
                whiteSpace: "nowrap",
              }}
            >
              {label}
            </span>
          </div>
        ))}
      </div>
      <div
        style={{
          flex: "1 1 200px",
          background: "var(--tile)",
          border: "1px solid var(--line2)",
          borderRadius: 9,
          padding: "8px 12px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          gap: 6,
          minWidth: 0,
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontFamily: MONO,
            fontSize: 10,
            color: "var(--ink3)",
          }}
        >
          <span>Sprint velocity</span>
          <span style={{ color: "var(--green)" }}>+14%</span>
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            gap: 5,
            height: 30,
          }}
        >
          {bars.map((h, i) => (
            <span
              key={i}
              style={{
                flex: 1,
                height: `${h}%`,
                borderRadius: 3,
                background:
                  i === bars.length - 1 ? "var(--accent)" : "var(--line)",
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
