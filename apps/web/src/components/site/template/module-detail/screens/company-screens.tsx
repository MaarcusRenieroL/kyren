const mono = "var(--font-geist-mono), ui-monospace, monospace";

const card = {
  background: "var(--tile)",
  border: "1px solid var(--line2)",
  borderRadius: "14px",
  padding: "14px 16px",
};

const pill = (color: string) => ({
  fontFamily: mono,
  fontSize: "11px",
  color,
  background: `color-mix(in oklab, ${color} 15%, transparent)`,
  padding: "2px 8px",
  borderRadius: "999px",
  whiteSpace: "nowrap" as const,
});

export function SettingsScreenOne() {
  const members = [
    ["PS", "Priya Shah", "priya@fernway.com", "Core", "Owner", "var(--accent)"],
    ["MO", "Mira Okafor", "mira@fernway.com", "Growth", "Admin", "var(--cyan)"],
    [
      "JL",
      "Jonas Lind",
      "jonas@fernway.com",
      "Growth",
      "Member",
      "var(--green)",
    ],
    [
      "EV",
      "Elena Vance",
      "elena@partner.io",
      "External",
      "Guest",
      "var(--amber)",
    ],
  ] as const;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <span style={{ fontSize: "16px", fontWeight: "600" }}>
          Organization members
        </span>
        <span style={pill("var(--cyan)")}>24 active</span>
      </div>
      <div style={{ ...card, padding: "4px 16px" }}>
        {members.map(([init, name, email, team, role, color], idx) => (
          <div
            key={email}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              padding: "12px 0",
              borderTop: idx > 0 ? "1px solid var(--line2)" : "none",
            }}
          >
            <span
              style={{
                width: "26px",
                height: "26px",
                borderRadius: "99px",
                background: "var(--tile2)",
                border: "1px solid var(--line)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: mono,
                fontSize: "10px",
                flexShrink: 0,
              }}
            >
              {init}
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: "13.5px", fontWeight: "500" }}>
                {name}
              </div>
              <div
                style={{
                  fontFamily: mono,
                  fontSize: "11px",
                  color: "var(--ink3)",
                }}
              >
                {email}
              </div>
            </div>
            <span
              style={{
                fontFamily: mono,
                fontSize: "11px",
                color: "var(--ink3)",
              }}
            >
              {team}
            </span>
            <span style={pill(color)}>{role}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SettingsScreenTwo() {
  const perms = [
    ["tasks.create", "Create tasks in project", true],
    ["docs.share_external", "Share docs outside org", false],
    ["modules.toggle", "Enable or disable modules", false],
  ] as const;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
      <div style={{ display: "flex", gap: "8px" }}>
        {["Organization", "Team", "Project"].map((scope, i) => (
          <span
            key={scope}
            style={{
              fontFamily: mono,
              fontSize: "11px",
              padding: "4px 12px",
              borderRadius: "999px",
              background: i === 2 ? "var(--ink)" : "var(--tile2)",
              color: i === 2 ? "var(--bg)" : "var(--ink2)",
              border: "1px solid var(--line2)",
            }}
          >
            {scope}
          </span>
        ))}
      </div>
      <div
        style={{
          ...card,
          display: "flex",
          flexDirection: "column",
          gap: "12px",
        }}
      >
        {perms.map(([key, label, on]) => (
          <div
            key={key}
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "10px",
            }}
          >
            <div>
              <div style={{ fontSize: "13px", fontWeight: "500" }}>{label}</div>
              <div
                style={{
                  fontFamily: mono,
                  fontSize: "11px",
                  color: "var(--ink3)",
                }}
              >
                {key}
              </div>
            </div>
            <span style={pill(on ? "var(--green)" : "var(--ink3)")}>
              {on ? "Allowed" : "Denied"}
            </span>
          </div>
        ))}
      </div>
      <div
        style={{
          ...card,
          background: "var(--tile2)",
          fontFamily: mono,
          fontSize: "11.5px",
          color: "var(--green)",
        }}
      >
        ✓ Access check: Mira Okafor can edit KYR-142 (via Growth team)
      </div>
    </div>
  );
}

export function SettingsScreenThree() {
  const events = [
    [
      "09:12",
      "Priya Shah",
      "Gave Member edit access to Docs",
      "Role",
      "var(--cyan)",
    ],
    [
      "09:40",
      "Jonas Lind",
      "Enabled Tickets for Fernway",
      "Module",
      "var(--green)",
    ],
    [
      "11:02",
      "Tomás Reyes",
      "Invited 2 guests to Onboarding v2",
      "Invite",
      "var(--amber)",
    ],
  ] as const;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
      <div style={{ fontSize: "16px", fontWeight: "600" }}>
        Immutable audit log
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
        {events.map(([time, actor, desc, tag, color]) => (
          <div
            key={time}
            style={{
              ...card,
              display: "flex",
              alignItems: "center",
              gap: "12px",
            }}
          >
            <span
              style={{
                fontFamily: mono,
                fontSize: "11px",
                color: "var(--ink3)",
              }}
            >
              {time}
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: "13px", fontWeight: "500" }}>{actor}</div>
              <div style={{ fontSize: "12.5px", color: "var(--ink2)" }}>
                {desc}
              </div>
            </div>
            <span style={pill(color)}>{tag}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminScreenOne() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
          gap: "10px",
        }}
      >
        {[
          ["Verified", "fernway.com", "var(--green)"],
          ["24 / 24", "2FA enrolled", "var(--cyan)"],
          ["Enforced", "IP allowlist", "var(--accent)"],
        ].map(([val, label, color]) => (
          <div key={label} style={card}>
            <div
              style={{
                fontFamily: mono,
                fontSize: "15px",
                fontWeight: "600",
                color,
              }}
            >
              {val}
            </div>
            <div
              style={{
                fontFamily: mono,
                fontSize: "11px",
                color: "var(--ink3)",
                marginTop: "4px",
              }}
            >
              {label}
            </div>
          </div>
        ))}
      </div>
      <div
        style={{
          ...card,
          display: "flex",
          flexDirection: "column",
          gap: "10px",
        }}
      >
        <div style={{ fontSize: "14px", fontWeight: "600" }}>
          Workspace usage
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: "13px",
            color: "var(--ink2)",
          }}
        >
          <span>API requests (30d)</span>
          <span style={{ fontFamily: mono }}>142,900 / 1M</span>
        </div>
        <div
          style={{
            height: "6px",
            borderRadius: "99px",
            background: "var(--line2)",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              width: "18%",
              height: "100%",
              background: "var(--cyan)",
              borderRadius: "99px",
            }}
          />
        </div>
      </div>
    </div>
  );
}

export function AdminScreenTwo() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <span style={{ fontSize: "16px", fontWeight: "600" }}>
          Security &amp; network
        </span>
        <span style={pill("var(--green)")}>SAML + 2FA</span>
      </div>
      <div
        style={{
          ...card,
          display: "flex",
          flexDirection: "column",
          gap: "10px",
        }}
      >
        <div
          style={{
            fontFamily: mono,
            fontSize: "11px",
            color: "var(--ink3)",
            textTransform: "uppercase",
          }}
        >
          Allowed CIDR ranges
        </div>
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <span style={pill("var(--cyan)")}>203.0.113.0/24 · Office</span>
          <span style={pill("var(--cyan)")}>198.51.100.12/32 · VPN</span>
        </div>
      </div>
      <div
        style={{
          ...card,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div>
          <div style={{ fontSize: "13.5px", fontWeight: "500" }}>
            Idle session timeout
          </div>
          <div style={{ fontSize: "12px", color: "var(--ink3)" }}>
            Automatic sign-out across devices
          </div>
        </div>
        <span style={pill("var(--accent)")}>14 days</span>
      </div>
    </div>
  );
}

export function AdminScreenThree() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
      <div style={{ fontSize: "16px", fontWeight: "600" }}>
        API keys &amp; webhooks
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
        {(
          [
            [
              "kyr_live_••••9f2a",
              "tasks:read, projects:read",
              "Active",
              "var(--green)",
            ],
            ["kyr_ci_••••4c1b", "tickets:write", "Active", "var(--cyan)"],
          ] as const
        ).map(([token, scope, state, color]) => (
          <div
            key={token}
            style={{
              ...card,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <div>
              <div
                style={{
                  fontFamily: mono,
                  fontSize: "12.5px",
                  fontWeight: "600",
                }}
              >
                {token}
              </div>
              <div
                style={{
                  fontFamily: mono,
                  fontSize: "11px",
                  color: "var(--ink3)",
                  marginTop: "2px",
                }}
              >
                {scope}
              </div>
            </div>
            <span style={pill(color)}>{state}</span>
          </div>
        ))}
        <div
          style={{
            ...card,
            background: "var(--tile2)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span style={{ fontFamily: mono, fontSize: "12px" }}>
            https://ci.fernway.com/hook
          </span>
          <span style={pill("var(--green)")}>200 OK · 42ms</span>
        </div>
      </div>
    </div>
  );
}

export function HrScreenOne() {
  const people = [
    [
      "MO",
      "Mira Okafor",
      "Product · Growth",
      "UTC+1",
      "Active",
      "var(--green)",
    ],
    ["JL", "Jonas Lind", "Design · Growth", "UTC+1", "Active", "var(--green)"],
    [
      "PS",
      "Priya Shah",
      "Engineering · Core",
      "UTC+5:30",
      "Active",
      "var(--green)",
    ],
    [
      "TR",
      "Tomás Reyes",
      "Support · Ops",
      "UTC-5",
      "Leave Fri",
      "var(--amber)",
    ],
  ] as const;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <span style={{ fontSize: "16px", fontWeight: "600" }}>
          People directory
        </span>
        <span style={pill("var(--green)")}>24 active</span>
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
          gap: "12px",
        }}
      >
        {people.map(([init, name, team, tz, status, color]) => (
          <div
            key={name}
            style={{
              ...card,
              display: "flex",
              alignItems: "center",
              gap: "12px",
            }}
          >
            <span
              style={{
                width: "32px",
                height: "32px",
                borderRadius: "99px",
                background: "var(--tile2)",
                border: "1px solid var(--line)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: mono,
                fontSize: "11px",
                flexShrink: 0,
              }}
            >
              {init}
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: "14px", fontWeight: "600" }}>{name}</div>
              <div
                style={{
                  fontFamily: mono,
                  fontSize: "11px",
                  color: "var(--ink3)",
                }}
              >
                {team} · {tz}
              </div>
            </div>
            <span style={pill(color)}>{status}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function HrScreenTwo() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <span style={{ fontSize: "16px", fontWeight: "600" }}>
          Leave approvals
        </span>
        <span style={pill("var(--amber)")}>2 pending</span>
      </div>
      {(
        [
          [
            "Tomás Reyes",
            "Oct 18 · 1 day PTO · Syncs to Calendar",
            "Pending",
            "var(--amber)",
          ],
          [
            "Elena Vance",
            "Oct 24–25 · 2 days PTO · Syncs to Payroll",
            "Pending",
            "var(--amber)",
          ],
        ] as const
      ).map(([name, detail, state, color]) => (
        <div
          key={name}
          style={{
            ...card,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "10px",
          }}
        >
          <div>
            <div style={{ fontSize: "14px", fontWeight: "500" }}>{name}</div>
            <div
              style={{
                fontSize: "12px",
                color: "var(--ink3)",
                marginTop: "2px",
              }}
            >
              {detail}
            </div>
          </div>
          <span style={pill(color)}>{state}</span>
        </div>
      ))}
    </div>
  );
}

export function HrScreenThree() {
  const cols = [
    ["Full Name", "full_name"],
    ["Work Email", "work_email"],
    ["Department", "department"],
    ["Start Date", "hire_date"],
  ] as const;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
      <div style={{ fontSize: "16px", fontWeight: "600" }}>CSV bulk import</div>
      <div style={{ ...card, padding: "4px 16px" }}>
        {cols.map(([csv, field], idx) => (
          <div
            key={csv}
            style={{
              display: "flex",
              justifyContent: "space-between",
              padding: "10px 0",
              borderTop: idx > 0 ? "1px solid var(--line2)" : "none",
              fontFamily: mono,
              fontSize: "12px",
            }}
          >
            <span style={{ color: "var(--ink2)" }}>{csv}</span>
            <span style={{ color: "var(--accent)" }}>→ {field}</span>
          </div>
        ))}
      </div>
      <div
        style={{
          ...card,
          background: "var(--tile2)",
          fontFamily: mono,
          fontSize: "11.5px",
          color: "var(--green)",
        }}
      >
        ✓ 24 employee rows validated · 0 errors
      </div>
    </div>
  );
}

export function PayrollScreenOne() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
      <div
        style={{
          ...card,
          background: "var(--tile2)",
          borderColor: "var(--amber)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "12px",
        }}
      >
        <div>
          <div
            style={{
              fontFamily: mono,
              fontSize: "11px",
              color: "var(--amber)",
            }}
          >
            OCTOBER 2026 RUN · 24 PEOPLE
          </div>
          <div
            style={{
              fontFamily: mono,
              fontSize: "24px",
              fontWeight: "700",
              marginTop: "4px",
            }}
          >
            $142,800
          </div>
        </div>
        <span style={pill("var(--amber)")}>Draft</span>
      </div>
      <div style={{ ...card, padding: "4px 16px" }}>
        {[
          ["September 2026", "$141,200 · 24 people", "Paid"],
          ["August 2026", "$136,400 · 23 people", "Paid"],
        ].map(([month, meta, state], idx) => (
          <div
            key={month}
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              padding: "12px 0",
              borderTop: idx > 0 ? "1px solid var(--line2)" : "none",
            }}
          >
            <div>
              <div style={{ fontSize: "14px", fontWeight: "500" }}>{month}</div>
              <div
                style={{
                  fontFamily: mono,
                  fontSize: "11px",
                  color: "var(--ink3)",
                }}
              >
                {meta}
              </div>
            </div>
            <span style={pill("var(--green)")}>{state}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PayrollScreenTwo() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
      <div style={{ fontSize: "16px", fontWeight: "600" }}>
        October run breakdown
      </div>
      <div
        style={{
          ...card,
          display: "flex",
          flexDirection: "column",
          gap: "10px",
        }}
      >
        <div
          style={{
            display: "flex",
            height: "10px",
            borderRadius: "99px",
            overflow: "hidden",
            gap: "2px",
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
            fontFamily: mono,
            fontSize: "11px",
            color: "var(--ink2)",
          }}
        >
          <span>Base $97.1k</span>
          <span>Taxes $31.4k</span>
          <span>Benefits $14.3k</span>
        </div>
      </div>
      <div style={{ ...card, padding: "4px 16px" }}>
        {[
          ["Mira Okafor", "$6,420.00"],
          ["Jonas Lind", "$5,890.00"],
          ["Priya Shah", "$6,840.00"],
        ].map(([name, net], idx) => (
          <div
            key={name}
            style={{
              display: "flex",
              justifyContent: "space-between",
              padding: "10px 0",
              borderTop: idx > 0 ? "1px solid var(--line2)" : "none",
              fontSize: "13.5px",
            }}
          >
            <span>{name}</span>
            <span style={{ fontFamily: mono, fontWeight: "600" }}>{net}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PayrollScreenThree() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div>
          <div style={{ fontSize: "16px", fontWeight: "600" }}>
            Payslip · Sep 2026
          </div>
          <div
            style={{ fontFamily: mono, fontSize: "11px", color: "var(--ink3)" }}
          >
            Mira Okafor · Northwind Labs
          </div>
        </div>
        <span style={pill("var(--green)")}>Download PDF</span>
      </div>
      <div
        style={{
          ...card,
          display: "flex",
          flexDirection: "column",
          gap: "10px",
        }}
      >
        {[
          ["Gross pay", "$8,200.00", "var(--ink)"],
          ["Taxes & deductions", "-$1,780.00", "var(--ink2)"],
        ].map(([label, amount, color]) => (
          <div
            key={label}
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: "13.5px",
              color,
            }}
          >
            <span>{label}</span>
            <span style={{ fontFamily: mono }}>{amount}</span>
          </div>
        ))}
        <div
          style={{
            borderTop: "1px solid var(--line2)",
            paddingTop: "10px",
            display: "flex",
            justifyContent: "space-between",
            fontSize: "15px",
            fontWeight: "600",
          }}
        >
          <span>Net paid</span>
          <span style={{ fontFamily: mono, color: "var(--green)" }}>
            $6,420.00
          </span>
        </div>
      </div>
    </div>
  );
}
