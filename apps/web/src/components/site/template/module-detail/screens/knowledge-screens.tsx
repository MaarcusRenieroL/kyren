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

export function FilesScreenOne() {
  const assets = [
    ["PDF", "var(--rose)", "checklist-flow-v3.pdf", "4.2 MB", "KYR-142"],
    ["ZIP", "var(--amber)", "brand-kit-2026.zip", "18 MB", "Marketing"],
    ["XLSX", "var(--green)", "q4-budget-plan.xlsx", "96 KB", "Company"],
    ["MP4", "var(--cyan)", "onboarding-walkthrough.mp4", "42 MB", "Docs"],
    ["SVG", "var(--accent)", "kyren-logo-kit.svg", "18 KB", "Design"],
    ["FIG", "var(--amber)", "permissions-matrix.fig", "6.4 MB", "KYR-138"],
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
        <span
          style={{ fontFamily: mono, fontSize: "12px", color: "var(--ink3)" }}
        >
          Files / Workspace Library
        </span>
        <span style={pill("var(--green)")}>All scanned clean</span>
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
          gap: "12px",
        }}
      >
        {assets.map(([ext, color, name, size, linked]) => (
          <div
            key={name}
            style={{
              ...card,
              display: "flex",
              flexDirection: "column",
              gap: "10px",
              minWidth: 0,
            }}
          >
            <div
              style={{
                height: "48px",
                borderRadius: "9px",
                background: "var(--tile2)",
                border: "1px solid var(--line2)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "0 10px",
              }}
            >
              <span style={pill(color)}>{ext}</span>
              <span
                style={{
                  fontFamily: mono,
                  fontSize: "10px",
                  color: "var(--green)",
                }}
              >
                ✓
              </span>
            </div>
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: "13px",
                  fontWeight: "500",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {name}
              </div>
              <div
                style={{
                  fontFamily: mono,
                  fontSize: "11px",
                  color: "var(--ink3)",
                  marginTop: "2px",
                }}
              >
                {size} · {linked}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function FilesScreenTwo() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      <div
        style={{
          height: "130px",
          borderRadius: "14px",
          background: "var(--tile2)",
          border: "1px solid var(--line2)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: "8px",
        }}
      >
        <span style={pill("var(--rose)")}>PDF · 14 pages</span>
        <span style={{ fontSize: "14px", fontWeight: "600" }}>
          checklist-flow-v3.pdf
        </span>
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
          gap: "10px",
          ...card,
          background: "var(--tile2)",
        }}
      >
        {[
          ["Uploaded by", "Jonas Lind"],
          ["Size", "4.2 MB"],
          ["Virus scan", "Verified clean"],
          ["Project", "Onboarding v2"],
        ].map(([k, v]) => (
          <div key={k}>
            <div
              style={{
                fontFamily: mono,
                fontSize: "10px",
                color: "var(--ink3)",
                textTransform: "uppercase",
              }}
            >
              {k}
            </div>
            <div
              style={{ fontSize: "13px", fontWeight: "500", marginTop: "2px" }}
            >
              {v}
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
          Referenced in 3 places
        </span>
        <div style={{ ...card, padding: "10px 14px", fontSize: "13px" }}>
          Task · KYR-142 Onboarding checklist
        </div>
        <div style={{ ...card, padding: "10px 14px", fontSize: "13px" }}>
          Doc · Onboarding checklist v2 — spec
        </div>
      </div>
    </div>
  );
}

export function FilesScreenThree() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
        }}
      >
        <span style={{ fontSize: "17px", fontWeight: "600" }}>
          Storage &amp; retention
        </span>
        <span
          style={{ fontFamily: mono, fontSize: "12px", color: "var(--ink2)" }}
        >
          324 MB / 50 GB
        </span>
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
          <span style={{ flex: 44, background: "var(--accent)" }} />
          <span style={{ flex: 32, background: "var(--cyan)" }} />
          <span style={{ flex: 24, background: "var(--amber)" }} />
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontFamily: mono,
            fontSize: "11px",
            color: "var(--ink3)",
          }}
        >
          <span>Media 142 MB</span>
          <span>Archives 104 MB</span>
          <span>Docs 78 MB</span>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
        {(
          [
            [
              "Malware scanning",
              "Automatic check on every upload",
              "Active",
              "var(--green)",
            ],
            [
              "Trash retention",
              "Auto-purge deleted files after 30 days",
              "30 days",
              "var(--cyan)",
            ],
            [
              "S3 object store",
              "Encrypted at rest in workspace bucket",
              "Synced",
              "var(--green)",
            ],
          ] as const
        ).map(([t, d, s, c]) => (
          <div
            key={t}
            style={{
              ...card,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "12px",
            }}
          >
            <div>
              <div style={{ fontSize: "14px", fontWeight: "500" }}>{t}</div>
              <div
                style={{
                  fontSize: "12px",
                  color: "var(--ink3)",
                  marginTop: "2px",
                }}
              >
                {d}
              </div>
            </div>
            <span style={pill(c)}>{s}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function WhiteboardsScreenOne() {
  const boards = [
    ["Onboarding flow v2", "6 frames · Jonas, Mira", "var(--accent)"],
    ["Q4 architecture map", "12 frames · Priya", "var(--cyan)"],
    ["Sprint 42 retro", "4 frames · Team", "var(--amber)"],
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
        <span style={{ fontSize: "17px", fontWeight: "600" }}>Whiteboards</span>
        <span style={pill("var(--cyan)")}>3 canvases</span>
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
          gap: "12px",
        }}
      >
        {boards.map(([title, meta, color]) => (
          <div
            key={title}
            style={{
              ...card,
              padding: "12px",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
            }}
          >
            <div
              style={{
                height: "96px",
                borderRadius: "10px",
                background: "var(--tile2)",
                backgroundImage:
                  "radial-gradient(var(--line) 1px, transparent 1px)",
                backgroundSize: "12px 12px",
                border: "1px solid var(--line2)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "8px",
              }}
            >
              <span
                style={{
                  width: "34px",
                  height: "22px",
                  borderRadius: "5px",
                  border: `1.5px solid ${color}`,
                  background: "var(--tile)",
                }}
              />
              <span
                style={{
                  width: "14px",
                  height: "1.5px",
                  background: "var(--ink3)",
                }}
              />
              <span
                style={{
                  width: "34px",
                  height: "22px",
                  borderRadius: "5px",
                  border: "1px solid var(--line)",
                  background: "var(--tile)",
                }}
              />
            </div>
            <div>
              <div style={{ fontSize: "14px", fontWeight: "600" }}>{title}</div>
              <div
                style={{
                  fontFamily: mono,
                  fontSize: "11px",
                  color: "var(--ink3)",
                  marginTop: "3px",
                }}
              >
                {meta}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function WhiteboardsScreenTwo() {
  const tools = ["Select", "Frame", "Sticky", "Arrow", "Text"] as const;
  const nodes = ["Sign up", "Workspace", "Invite", "Today"] as const;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "8px",
        }}
      >
        <div
          style={{
            display: "flex",
            gap: "6px",
            background: "var(--tile2)",
            padding: "4px",
            borderRadius: "999px",
            border: "1px solid var(--line2)",
          }}
        >
          {tools.map((tool, i) => (
            <span
              key={tool}
              style={{
                fontFamily: mono,
                fontSize: "11px",
                padding: "3px 10px",
                borderRadius: "999px",
                background: i === 0 ? "var(--ink)" : "transparent",
                color: i === 0 ? "var(--bg)" : "var(--ink2)",
              }}
            >
              {tool}
            </span>
          ))}
        </div>
        <span style={pill("var(--green)")}>2 cursors live</span>
      </div>
      <div
        style={{
          position: "relative",
          minHeight: "220px",
          borderRadius: "14px",
          border: "1px solid var(--line2)",
          background: "var(--tile2)",
          backgroundImage: "radial-gradient(var(--line) 1px, transparent 1px)",
          backgroundSize: "14px 14px",
          padding: "24px 16px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          gap: "24px",
        }}
      >
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "center",
            gap: "8px",
          }}
        >
          {nodes.map((node, i) => (
            <div
              key={node}
              style={{ display: "flex", alignItems: "center", gap: "8px" }}
            >
              <div
                style={{
                  background: "var(--tile)",
                  border:
                    i === 1
                      ? "1.5px solid var(--accent)"
                      : "1px solid var(--line)",
                  borderRadius: "9px",
                  padding: "8px 14px",
                  fontSize: "13px",
                  fontWeight: "500",
                }}
              >
                {node}
              </div>
              {i < nodes.length - 1 ? (
                <span style={{ fontFamily: mono, color: "var(--ink3)" }}>
                  →
                </span>
              ) : null}
            </div>
          ))}
        </div>
        <div
          style={{
            alignSelf: "center",
            background: "color-mix(in oklab, var(--amber) 18%, var(--tile))",
            border: "1px solid var(--amber)",
            borderRadius: "8px",
            padding: "8px 12px",
            fontSize: "12px",
          }}
        >
          Skip step 4 for invited members (KYR-142)
        </div>
        <span
          style={{
            position: "absolute",
            right: "18px",
            top: "18px",
            fontFamily: mono,
            fontSize: "10px",
            background: "var(--accent)",
            color: "var(--accent-ink)",
            padding: "2px 8px",
            borderRadius: "999px",
          }}
        >
          Jonas
        </span>
        <span
          style={{
            position: "absolute",
            left: "22px",
            bottom: "18px",
            fontFamily: mono,
            fontSize: "10px",
            background: "var(--cyan)",
            color: "var(--bg)",
            padding: "2px 8px",
            borderRadius: "999px",
          }}
        >
          Mira
        </span>
      </div>
    </div>
  );
}

export function WhiteboardsScreenThree() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      <div>
        <div style={{ fontSize: "17px", fontWeight: "600" }}>
          Frames &amp; linked work
        </div>
        <div
          style={{
            fontFamily: mono,
            fontSize: "11px",
            color: "var(--ink3)",
            marginTop: "3px",
          }}
        >
          Embed frames inside Docs or link to Tasks
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
        {(
          [
            ["01 · Entry flow", "Linked to KYR-142", "Task", "var(--amber)"],
            [
              "02 · Workspace setup",
              "Embedded in Onboarding spec",
              "Doc",
              "var(--cyan)",
            ],
            [
              "03 · Invite permissions",
              "Shared with Growth team",
              "Team",
              "var(--green)",
            ],
          ] as const
        ).map(([frame, sub, tag, color]) => (
          <div
            key={frame}
            style={{
              ...card,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "12px",
            }}
          >
            <div>
              <div style={{ fontSize: "14px", fontWeight: "500" }}>{frame}</div>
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
            <span style={pill(color)}>{tag}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
