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

export function ProjectsScreenOne() {
  const projects = [
    ["KYR", "Onboarding v2", "12 tasks", 75, "var(--amber)", ["MO", "JL"]],
    ["KYR", "Docs permissions", "8 tasks", 90, "var(--cyan)", ["PS", "MO"]],
    ["BIL", "Billing integer cents", "4 tasks", 55, "var(--accent)", ["TR"]],
    ["OPS", "Roles migration", "6 tasks", 100, "var(--green)", ["PS", "JL"]],
  ] as const;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <span style={{ fontSize: "17px", fontWeight: "600" }}>
          Active projects
        </span>
        <span style={pill("var(--cyan)")}>4 projects</span>
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
          gap: "12px",
        }}
      >
        {projects.map(([key, name, count, pct, color, members]) => (
          <div
            key={name}
            style={{
              ...card,
              display: "flex",
              flexDirection: "column",
              gap: "12px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "8px",
              }}
            >
              <span
                style={{
                  fontFamily: mono,
                  fontSize: "11px",
                  color: "var(--ink3)",
                }}
              >
                {key}
              </span>
              <span style={pill(color)}>{pct}%</span>
            </div>
            <div>
              <div
                style={{
                  fontSize: "15px",
                  fontWeight: "600",
                  color: "var(--ink)",
                }}
              >
                {name}
              </div>
              <div
                style={{
                  fontFamily: mono,
                  fontSize: "11px",
                  color: "var(--ink3)",
                  marginTop: "3px",
                }}
              >
                {count}
              </div>
            </div>
            <div
              style={{
                height: "5px",
                borderRadius: "99px",
                background: "var(--line2)",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  width: `${pct}%`,
                  height: "100%",
                  background: color,
                  borderRadius: "99px",
                }}
              />
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
              {members.map((m) => (
                <span
                  key={m}
                  style={{
                    width: "22px",
                    height: "22px",
                    borderRadius: "99px",
                    background: "var(--tile2)",
                    border: "1px solid var(--line)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontFamily: mono,
                    fontSize: "9px",
                    color: "var(--ink2)",
                  }}
                >
                  {m}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ProjectsScreenTwo() {
  const milestones = [
    ["Onboarding v2", "Oct 2 – Oct 24", 10, 68, "var(--amber)"],
    ["Docs permissions", "Oct 10 – Nov 8", 24, 58, "var(--cyan)"],
    ["Billing cents", "Nov 1 – Dec 4", 46, 48, "var(--accent)"],
  ] as const;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <span style={{ fontSize: "17px", fontWeight: "600" }}>
          Milestone roadmap
        </span>
        <span
          style={{ fontFamily: mono, fontSize: "11px", color: "var(--ink3)" }}
        >
          Q4 · Oct – Dec
        </span>
      </div>
      <div
        style={{
          ...card,
          display: "flex",
          flexDirection: "column",
          gap: "14px",
        }}
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, 1fr)",
            fontFamily: mono,
            fontSize: "11px",
            color: "var(--ink3)",
            borderBottom: "1px solid var(--line2)",
            paddingBottom: "8px",
          }}
        >
          <span>Oct</span>
          <span style={{ textAlign: "center" }}>Nov</span>
          <span style={{ textAlign: "right" }}>Dec</span>
        </div>
        {milestones.map(([name, dates, left, width, color]) => (
          <div
            key={name}
            style={{ display: "flex", flexDirection: "column", gap: "6px" }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: "13px",
              }}
            >
              <span style={{ fontWeight: "500", color: "var(--ink)" }}>
                {name}
              </span>
              <span
                style={{
                  fontFamily: mono,
                  fontSize: "11px",
                  color: "var(--ink3)",
                }}
              >
                {dates}
              </span>
            </div>
            <div
              style={{
                position: "relative",
                height: "18px",
                borderRadius: "6px",
                background: "var(--tile2)",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  left: `${left}%`,
                  width: `${width}%`,
                  top: "3px",
                  bottom: "3px",
                  borderRadius: "4px",
                  background: color,
                }}
              />
            </div>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
        <span
          style={{
            fontFamily: mono,
            fontSize: "11px",
            color: "var(--ink3)",
            textTransform: "uppercase",
          }}
        >
          Linked work under KYR
        </span>
        <div
          style={{
            ...card,
            padding: "10px 14px",
            fontSize: "13px",
            display: "flex",
            justifyContent: "space-between",
          }}
        >
          <span>KYR-142 · Invite step validation</span>
          <span style={pill("var(--amber)")}>In progress</span>
        </div>
        <div
          style={{
            ...card,
            padding: "10px 14px",
            fontSize: "13px",
            display: "flex",
            justifyContent: "space-between",
          }}
        >
          <span>Doc · Onboarding checklist v2 spec</span>
          <span style={pill("var(--cyan)")}>Synced</span>
        </div>
      </div>
    </div>
  );
}

export function ProjectsScreenThree() {
  const access = [
    ["Growth team", "8 members · Tasks & Docs", "Editor", "var(--green)"],
    ["Product team", "5 members · Full project", "Editor", "var(--green)"],
    ["Engineering", "11 members · Read & comment", "Viewer", "var(--cyan)"],
    ["External guests", "2 invited · Specific docs", "Scoped", "var(--amber)"],
  ] as const;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div>
          <div style={{ fontSize: "17px", fontWeight: "600" }}>
            Project access
          </div>
          <div
            style={{
              fontFamily: mono,
              fontSize: "11px",
              color: "var(--ink3)",
              marginTop: "3px",
            }}
          >
            Inherited by all tasks and docs in KYR
          </div>
        </div>
        <span style={pill("var(--accent)")}>Inherited</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
        {access.map(([team, sub, role, color]) => (
          <div
            key={team}
            style={{
              ...card,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "12px",
            }}
          >
            <div>
              <div
                style={{
                  fontSize: "14px",
                  fontWeight: "500",
                  color: "var(--ink)",
                }}
              >
                {team}
              </div>
              <div
                style={{
                  fontSize: "12px",
                  color: "var(--ink3)",
                  marginTop: "2px",
                }}
              >
                {sub}
              </div>
            </div>
            <span style={pill(color)}>{role}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function DashboardScreenOne() {
  const kpis = [
    ["26", "Open tasks", "var(--cyan)"],
    ["18", "Done sprint", "var(--green)"],
    ["94%", "On-time", "var(--amber)"],
    ["2.4d", "Avg cycle", "var(--accent)"],
  ] as const;
  const weeks = [
    ["W37", 45],
    ["W38", 62],
    ["W39", 54],
    ["W40", 78],
    ["W41", 86],
    ["W42", 95],
  ] as const;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
          gap: "10px",
        }}
      >
        {kpis.map(([val, label, color]) => (
          <div key={label} style={{ ...card, padding: "12px" }}>
            <div
              style={{
                fontFamily: mono,
                fontSize: "20px",
                fontWeight: "700",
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
          gap: "12px",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span style={{ fontSize: "14px", fontWeight: "600" }}>
            Sprint velocity
          </span>
          <span style={pill("var(--green)")}>+14% vs W41</span>
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            gap: "12px",
            height: "110px",
            paddingTop: "8px",
          }}
        >
          {weeks.map(([w, pct], i) => (
            <div
              key={w}
              style={{
                flex: 1,
                height: "100%",
                display: "flex",
                flexDirection: "column",
                justifyContent: "flex-end",
                alignItems: "center",
                gap: "6px",
              }}
            >
              <div
                style={{
                  width: "100%",
                  height: `${pct}%`,
                  borderRadius: "6px",
                  background:
                    i === weeks.length - 1 ? "var(--accent)" : "var(--line)",
                }}
              />
              <span
                style={{
                  fontFamily: mono,
                  fontSize: "10px",
                  color: "var(--ink3)",
                }}
              >
                {w}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function DashboardScreenTwo() {
  const breakdown = [
    ["Onboarding v2", [50, 22, 18, 10]],
    ["Docs permissions", [64, 24, 12, 0]],
    ["Billing cents", [35, 25, 30, 10]],
    ["Roles migration", [88, 12, 0, 0]],
  ] as const;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <span style={{ fontSize: "17px", fontWeight: "600" }}>
          Status by project
        </span>
        <span
          style={{ fontFamily: mono, fontSize: "11px", color: "var(--ink3)" }}
        >
          Live SSE
        </span>
      </div>
      <div
        style={{
          ...card,
          display: "flex",
          flexDirection: "column",
          gap: "16px",
        }}
      >
        {breakdown.map(([name, [done, rev, prog, todo]]) => (
          <div
            key={name}
            style={{ display: "flex", flexDirection: "column", gap: "6px" }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: "13px",
              }}
            >
              <span style={{ fontWeight: "500" }}>{name}</span>
              <span
                style={{
                  fontFamily: mono,
                  fontSize: "11px",
                  color: "var(--ink3)",
                }}
              >
                {done}% done
              </span>
            </div>
            <div
              style={{
                display: "flex",
                height: "8px",
                borderRadius: "99px",
                overflow: "hidden",
                gap: "2px",
              }}
            >
              {done > 0 ? (
                <span style={{ flex: done, background: "var(--green)" }} />
              ) : null}
              {rev > 0 ? (
                <span style={{ flex: rev, background: "var(--cyan)" }} />
              ) : null}
              {prog > 0 ? (
                <span style={{ flex: prog, background: "var(--amber)" }} />
              ) : null}
              {todo > 0 ? (
                <span style={{ flex: todo, background: "var(--line)" }} />
              ) : null}
            </div>
          </div>
        ))}
      </div>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "14px",
          fontFamily: mono,
          fontSize: "11px",
          color: "var(--ink2)",
        }}
      >
        <span>● Done</span>
        <span style={{ color: "var(--cyan)" }}>● In review</span>
        <span style={{ color: "var(--amber)" }}>● In progress</span>
        <span style={{ color: "var(--ink3)" }}>● To do</span>
      </div>
    </div>
  );
}

export function DashboardScreenThree() {
  const team = [
    ["MO", "Mira Okafor", "5 active", 70, "var(--green)", "Balanced"],
    ["JL", "Jonas Lind", "4 active", 55, "var(--cyan)", "Clear"],
    ["PS", "Priya Shah", "7 active", 92, "var(--amber)", "Near cap"],
    ["TR", "Tomás Reyes", "3 active", 45, "var(--green)", "Available"],
  ] as const;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      <div>
        <div style={{ fontSize: "17px", fontWeight: "600" }}>Team workload</div>
        <div
          style={{
            fontFamily: mono,
            fontSize: "11px",
            color: "var(--ink3)",
            marginTop: "3px",
          }}
        >
          Capacity based on open assigned tasks
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
        {team.map(([initials, name, tasks, pct, color, status]) => (
          <div
            key={name}
            style={{
              ...card,
              display: "flex",
              flexDirection: "column",
              gap: "8px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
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
                }}
              >
                {initials}
              </span>
              <div style={{ flex: 1 }}>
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
                  {tasks}
                </div>
              </div>
              <span style={pill(color)}>{status}</span>
            </div>
            <div
              style={{
                height: "5px",
                borderRadius: "99px",
                background: "var(--line2)",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  width: `${pct}%`,
                  height: "100%",
                  background: color,
                  borderRadius: "99px",
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
