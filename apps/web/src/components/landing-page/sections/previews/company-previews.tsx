import { MONO } from "../../landing-styles";

const frame = {
  background: "var(--tile2)",
  border: "1px solid var(--line2)",
  borderRadius: 12,
  padding: "10px 12px",
  overflow: "hidden" as const,
};

export function SettingsPreview() {
  const roles = [
    ["Owner", "2", "Everything"],
    ["Admin", "3", "Manage modules"],
    ["Member", "14", "Own work"],
    ["Guest", "5", "Shared items"],
  ] as const;

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
        gap: 8,
      }}
    >
      {roles.map(([role, count, scope]) => (
        <div
          key={role}
          style={{
            ...frame,
            padding: "8px 10px",
            display: "flex",
            flexDirection: "column",
            gap: 2,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <span
              style={{ fontSize: 12.5, fontWeight: 600, color: "var(--ink)" }}
            >
              {role}
            </span>
            <span
              style={{ fontFamily: MONO, fontSize: 10.5, color: "var(--ink3)" }}
            >
              {count}
            </span>
          </div>
          <span
            style={{
              fontFamily: MONO,
              fontSize: 10,
              color: "var(--ink2)",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {scope}
          </span>
        </div>
      ))}
    </div>
  );
}

export function AdminPreview() {
  return (
    <div style={{ ...frame, padding: "4px 12px" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "8px 0",
          fontSize: 12.5,
        }}
      >
        <span style={{ color: "var(--ink)" }}>fernway.com</span>
        <span
          style={{
            fontFamily: MONO,
            fontSize: 10,
            color: "var(--green)",
            background: "color-mix(in oklab, var(--green) 15%, transparent)",
            padding: "2px 7px",
            borderRadius: 999,
          }}
        >
          Verified
        </span>
      </div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "8px 0",
          borderTop: "1px solid var(--line2)",
          fontSize: 12.5,
        }}
      >
        <span style={{ color: "var(--ink)" }}>SSO &amp; 2FA required</span>
        <span
          aria-hidden="true"
          style={{
            width: 28,
            height: 16,
            borderRadius: 999,
            background: "var(--accent)",
            position: "relative",
            flexShrink: 0,
          }}
        >
          <span
            style={{
              position: "absolute",
              top: 2,
              right: 2,
              width: 12,
              height: 12,
              borderRadius: 99,
              background: "var(--accent-ink)",
            }}
          />
        </span>
      </div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "8px 0",
          borderTop: "1px solid var(--line2)",
          fontSize: 12.5,
        }}
      >
        <span style={{ color: "var(--ink2)" }}>Audit retention</span>
        <span
          style={{ fontFamily: MONO, fontSize: 10.5, color: "var(--ink3)" }}
        >
          365 days
        </span>
      </div>
    </div>
  );
}

export function HrPreview() {
  const people = [
    ["MO", "var(--lav)", "Mira Okafor", "Product · Growth"],
    ["JL", "var(--sky)", "Jonas Lind", "Design · Growth"],
  ] as const;

  return (
    <div style={{ ...frame, display: "flex", flexDirection: "column", gap: 8 }}>
      {people.map(([initials, bg, name, team]) => (
        <div
          key={name}
          style={{ display: "flex", alignItems: "center", gap: 9 }}
        >
          <span
            style={{
              width: 24,
              height: 24,
              borderRadius: 99,
              background: bg,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: MONO,
              fontSize: 9.5,
              color: "var(--ink)",
              flexShrink: 0,
            }}
          >
            {initials}
          </span>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div
              style={{ fontSize: 12.5, fontWeight: 500, color: "var(--ink)" }}
            >
              {name}
            </div>
            <div
              style={{ fontFamily: MONO, fontSize: 10, color: "var(--ink3)" }}
            >
              {team}
            </div>
          </div>
        </div>
      ))}
      <div
        style={{
          fontFamily: MONO,
          fontSize: 10.5,
          color: "var(--amber)",
          background: "color-mix(in oklab, var(--amber) 14%, transparent)",
          borderRadius: 7,
          padding: "5px 9px",
        }}
      >
        2 time-off requests pending
      </div>
    </div>
  );
}

export function PayrollPreview() {
  return (
    <div style={{ ...frame, display: "flex", flexDirection: "column", gap: 9 }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
        }}
      >
        <span style={{ fontSize: 12, color: "var(--ink2)" }}>
          October run · 24 people
        </span>
        <span
          style={{
            fontFamily: MONO,
            fontSize: 10,
            color: "var(--amber)",
            background: "color-mix(in oklab, var(--amber) 15%, transparent)",
            padding: "2px 7px",
            borderRadius: 999,
          }}
        >
          Draft
        </span>
      </div>
      <div
        style={{
          fontFamily: MONO,
          fontSize: 18,
          fontWeight: 600,
          color: "var(--ink)",
          fontVariantNumeric: "tabular-nums",
        }}
      >
        $142,800
      </div>
      <div
        style={{
          display: "flex",
          height: 6,
          borderRadius: 99,
          overflow: "hidden",
          gap: 2,
        }}
      >
        <span style={{ flex: 68, background: "var(--accent)" }} />
        <span style={{ flex: 22, background: "var(--cyan)" }} />
        <span style={{ flex: 10, background: "var(--green)" }} />
      </div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          fontFamily: MONO,
          fontSize: 10,
          color: "var(--ink3)",
        }}
      >
        <span>Base · Taxes · Benefits</span>
        <span style={{ color: "var(--green)" }}>Sep · Paid</span>
      </div>
    </div>
  );
}
