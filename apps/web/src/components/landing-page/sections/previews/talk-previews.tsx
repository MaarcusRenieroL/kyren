import { MONO } from "../../landing-styles";

const frame = {
  background: "var(--tile2)",
  border: "1px solid var(--line2)",
  borderRadius: 12,
  padding: "10px 12px",
  overflow: "hidden" as const,
};

export function ChatPreview() {
  return (
    <div style={{ ...frame, display: "flex", flexDirection: "column", gap: 8 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          fontFamily: MONO,
          fontSize: 10,
          color: "var(--ink3)",
        }}
      >
        <span>#onboarding</span>
        <span style={{ color: "var(--green)" }}>● Live</span>
      </div>
      <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
        <span
          style={{
            width: 22,
            height: 22,
            borderRadius: 99,
            background: "var(--lav)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: MONO,
            fontSize: 9.5,
            color: "var(--ink)",
            flexShrink: 0,
          }}
        >
          MO
        </span>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontSize: 12, color: "var(--ink)" }}>
            Can we skip step 4 for{" "}
            <span
              style={{
                fontFamily: MONO,
                fontSize: 10.5,
                color: "var(--accent)",
                background:
                  "color-mix(in oklab, var(--accent) 14%, transparent)",
                padding: "1px 5px",
                borderRadius: 4,
              }}
            >
              KYR-142
            </span>
            ?
          </div>
          <div
            style={{
              marginTop: 4,
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
              fontFamily: MONO,
              fontSize: 10,
              color: "var(--ink2)",
              background: "var(--tile)",
              border: "1px solid var(--line2)",
              borderRadius: 999,
              padding: "1px 7px",
            }}
          >
            👍 3
          </div>
        </div>
      </div>
    </div>
  );
}

export function MailPreview() {
  const rows = [
    [
      "support@",
      "Invoice question from customer",
      "Open",
      "var(--amber)",
      true,
    ],
    ["hello@", "Partnership enquiry", "Assigned", "var(--cyan)", false],
  ] as const;

  return (
    <div style={{ ...frame, padding: "4px 12px" }}>
      {rows.map(([addr, subject, status, color, unread], idx) => (
        <div
          key={addr}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "9px 0",
            borderTop: idx > 0 ? "1px solid var(--line2)" : "none",
            fontSize: 12.5,
          }}
        >
          <span
            style={{
              width: 6,
              height: 6,
              borderRadius: 99,
              background: unread ? "var(--accent)" : "transparent",
              border: unread ? "none" : "1px solid var(--line)",
              flexShrink: 0,
            }}
          />
          <span
            style={{
              fontFamily: MONO,
              fontSize: 10.5,
              color: "var(--ink3)",
              whiteSpace: "nowrap",
              flexShrink: 0,
            }}
          >
            {addr}
          </span>
          <span
            style={{
              flex: 1,
              minWidth: 0,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
              color: unread ? "var(--ink)" : "var(--ink2)",
              fontWeight: unread ? 500 : 400,
            }}
          >
            {subject}
          </span>
          <span
            style={{
              fontFamily: MONO,
              fontSize: 10,
              color,
              background: `color-mix(in oklab, ${color} 15%, transparent)`,
              padding: "2px 7px",
              borderRadius: 999,
              whiteSpace: "nowrap",
              flexShrink: 0,
            }}
          >
            {status}
          </span>
        </div>
      ))}
    </div>
  );
}

export function CalendarPreview() {
  const days = [
    ["Mon", "15", false],
    ["Tue", "16", false],
    ["Wed", "17", false],
    ["Thu", "18", true],
    ["Fri", "19", false],
  ] as const;

  return (
    <div style={{ ...frame, display: "flex", flexDirection: "column", gap: 8 }}>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
          gap: 6,
        }}
      >
        {days.map(([day, num, active]) => (
          <div
            key={day}
            style={{
              borderRadius: 8,
              padding: "4px 0",
              textAlign: "center",
              background: active ? "var(--accent)" : "var(--tile)",
              color: active ? "var(--accent-ink)" : "var(--ink2)",
              border: active ? "none" : "1px solid var(--line2)",
            }}
          >
            <div style={{ fontFamily: MONO, fontSize: 9, opacity: 0.8 }}>
              {day}
            </div>
            <div style={{ fontFamily: MONO, fontSize: 12, fontWeight: 600 }}>
              {num}
            </div>
          </div>
        ))}
      </div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          background: "var(--tile)",
          border: "1px solid var(--line2)",
          borderLeft: "3px solid var(--cyan)",
          borderRadius: 7,
          padding: "6px 10px",
          fontSize: 12,
        }}
      >
        <span style={{ color: "var(--ink)", fontWeight: 500 }}>
          Product sync
        </span>
        <span
          style={{ fontFamily: MONO, fontSize: 10.5, color: "var(--ink3)" }}
        >
          10:00 · 25m
        </span>
      </div>
    </div>
  );
}

export function TicketsPreview() {
  const rows = [
    ["P1", "var(--rose)", "SUP-88 · Empty checklist", "→ KYR-142"],
    ["P2", "var(--amber)", "SUP-91 · Mobile export", "1h 12m"],
  ] as const;

  return (
    <div style={{ ...frame, padding: "4px 12px" }}>
      {rows.map(([sev, color, title, meta], idx) => (
        <div
          key={title}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "9px 0",
            borderTop: idx > 0 ? "1px solid var(--line2)" : "none",
            fontSize: 12.5,
          }}
        >
          <span
            style={{
              fontFamily: MONO,
              fontSize: 10,
              fontWeight: 600,
              color,
              background: `color-mix(in oklab, ${color} 15%, transparent)`,
              padding: "2px 6px",
              borderRadius: 5,
              flexShrink: 0,
            }}
          >
            {sev}
          </span>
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
            {title}
          </span>
          <span
            style={{
              fontFamily: MONO,
              fontSize: 10.5,
              color: meta.startsWith("→") ? "var(--accent)" : "var(--ink3)",
              whiteSpace: "nowrap",
              flexShrink: 0,
            }}
          >
            {meta}
          </span>
        </div>
      ))}
    </div>
  );
}
