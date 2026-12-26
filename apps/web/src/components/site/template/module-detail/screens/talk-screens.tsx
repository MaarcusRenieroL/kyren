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

export function ChatScreenOne() {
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
          # onboarding
        </span>
        <span style={pill("var(--green)")}>● SSE Live</span>
      </div>
      <div
        style={{
          ...card,
          display: "flex",
          flexDirection: "column",
          gap: "14px",
        }}
      >
        <div style={{ display: "flex", gap: "10px" }}>
          <span
            style={{
              width: "26px",
              height: "26px",
              borderRadius: "99px",
              background: "var(--lav)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: mono,
              fontSize: "10px",
              flexShrink: 0,
            }}
          >
            MO
          </span>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: "13px" }}>
              <strong>Mira Okafor</strong>{" "}
              <span
                style={{
                  fontFamily: mono,
                  fontSize: "11px",
                  color: "var(--ink3)",
                }}
              >
                09:42
              </span>
            </div>
            <div
              style={{
                fontSize: "13.5px",
                color: "var(--ink2)",
                marginTop: "3px",
              }}
            >
              Can we skip step 4 for invited teammates on{" "}
              <span
                style={{
                  fontFamily: mono,
                  fontSize: "11px",
                  color: "var(--accent)",
                }}
              >
                KYR-142
              </span>
              ?
            </div>
            <div
              style={{
                marginTop: "8px",
                background: "var(--tile2)",
                border: "1px solid var(--line2)",
                borderLeft: "3px solid var(--amber)",
                borderRadius: "8px",
                padding: "8px 10px",
                fontSize: "12.5px",
                display: "flex",
                justifyContent: "space-between",
              }}
            >
              <span>KYR-142 · Onboarding checklist</span>
              <span
                style={{
                  fontFamily: mono,
                  fontSize: "11px",
                  color: "var(--amber)",
                }}
              >
                In progress
              </span>
            </div>
          </div>
        </div>
        <div style={{ display: "flex", gap: "10px" }}>
          <span
            style={{
              width: "26px",
              height: "26px",
              borderRadius: "99px",
              background: "var(--sky)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: mono,
              fontSize: "10px",
              flexShrink: 0,
            }}
          >
            JL
          </span>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: "13px" }}>
              <strong>Jonas Lind</strong>{" "}
              <span
                style={{
                  fontFamily: mono,
                  fontSize: "11px",
                  color: "var(--ink3)",
                }}
              >
                09:45
              </span>
            </div>
            <div
              style={{
                fontSize: "13.5px",
                color: "var(--ink2)",
                marginTop: "3px",
              }}
            >
              Agreed—updated the flow on the whiteboard.
            </div>
            <div style={{ display: "flex", gap: "6px", marginTop: "6px" }}>
              <span
                style={{
                  fontFamily: mono,
                  fontSize: "11px",
                  background: "var(--tile2)",
                  border: "1px solid var(--line2)",
                  borderRadius: "999px",
                  padding: "2px 8px",
                }}
              >
                👍 3
              </span>
              <span
                style={{
                  fontFamily: mono,
                  fontSize: "11px",
                  background: "var(--tile2)",
                  border: "1px solid var(--line2)",
                  borderRadius: "999px",
                  padding: "2px 8px",
                }}
              >
                🔥 2
              </span>
            </div>
          </div>
        </div>
      </div>
      <div
        style={{
          ...card,
          padding: "10px 14px",
          color: "var(--ink3)",
          fontSize: "13px",
        }}
      >
        Message #onboarding · Type @ to mention or / for tasks
      </div>
    </div>
  );
}

export function ChatScreenTwo() {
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
          Thread · 3 replies
        </span>
        <span style={pill("var(--cyan)")}>#onboarding</span>
      </div>
      <div
        style={{
          ...card,
          display: "flex",
          flexDirection: "column",
          gap: "12px",
        }}
      >
        <div style={{ fontSize: "13.5px", color: "var(--ink)" }}>
          <strong>Mira:</strong> Invited members shouldn&apos;t see org creation
          again.
        </div>
        <div
          style={{
            borderLeft: "2px solid var(--line)",
            paddingLeft: "12px",
            display: "flex",
            flexDirection: "column",
            gap: "10px",
            fontSize: "13px",
            color: "var(--ink2)",
          }}
        >
          <div>
            <strong>Priya:</strong> Routing them directly to Today once
            verified.
          </div>
          <div>
            <strong>Tomás:</strong> Matches SUP-88 from yesterday&apos;s support
            queue.
          </div>
        </div>
      </div>
      <div
        style={{
          ...card,
          background: "var(--tile2)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <span style={{ fontSize: "13px", fontWeight: "500" }}>
          Linked to task
        </span>
        <span style={pill("var(--accent)")}>→ KYR-142</span>
      </div>
    </div>
  );
}

export function ChatScreenThree() {
  const items = [
    ["#eng", "@Mira", "GIN search indexes shipped on KYR-97", "2m"],
    ["#onboarding", "@Jonas", "Updated checklist-flow-v3.pdf", "14m"],
    ["#support", "Saved", "Workaround for mobile CSV export", "1h"],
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
        <span style={{ fontSize: "16px", fontWeight: "600" }}>Catch-up</span>
        <span style={pill("var(--amber)")}>2 unread mentions</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
        {items.map(([ch, tag, msg, time]) => (
          <div
            key={msg}
            style={{
              ...card,
              display: "flex",
              flexDirection: "column",
              gap: "6px",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontFamily: mono,
                fontSize: "11px",
              }}
            >
              <span style={{ color: "var(--accent)" }}>
                {ch} · {tag}
              </span>
              <span style={{ color: "var(--ink3)" }}>{time}</span>
            </div>
            <div style={{ fontSize: "13.5px", color: "var(--ink)" }}>{msg}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function MailScreenOne() {
  const threads = [
    [
      "support@",
      "billing@acme.io",
      "Invoice question on annual seat proration",
      "Open",
      "var(--amber)",
      true,
    ],
    [
      "hello@",
      "sara@northstar.vc",
      "Partnership enquiry for Q4 cohort",
      "Assigned",
      "var(--cyan)",
      true,
    ],
    [
      "jobs@",
      "alex.chen@mail.com",
      "Application: Senior product designer",
      "Replied",
      "var(--green)",
      false,
    ],
  ] as const;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
        {["All 12", "support@", "hello@", "jobs@"].map((tab, i) => (
          <span
            key={tab}
            style={{
              fontFamily: mono,
              fontSize: "11px",
              padding: "4px 12px",
              borderRadius: "999px",
              background: i === 0 ? "var(--ink)" : "var(--tile2)",
              color: i === 0 ? "var(--bg)" : "var(--ink2)",
              border: "1px solid var(--line2)",
            }}
          >
            {tab}
          </span>
        ))}
      </div>
      <div style={{ ...card, padding: "4px 16px" }}>
        {threads.map(([box, from, subj, status, color, unread], idx) => (
          <div
            key={subj}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              padding: "13px 0",
              borderTop: idx > 0 ? "1px solid var(--line2)" : "none",
            }}
          >
            <span
              style={{
                width: "7px",
                height: "7px",
                borderRadius: "99px",
                background: unread ? "var(--accent)" : "transparent",
                border: unread ? "none" : "1px solid var(--line)",
                flexShrink: 0,
              }}
            />
            <span
              style={{
                fontFamily: mono,
                fontSize: "11px",
                color: "var(--ink3)",
                minWidth: "68px",
              }}
            >
              {box}
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div
                style={{
                  fontSize: "13.5px",
                  fontWeight: unread ? "600" : "400",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {subj}
              </div>
              <div
                style={{
                  fontFamily: mono,
                  fontSize: "11px",
                  color: "var(--ink3)",
                }}
              >
                {from}
              </div>
            </div>
            <span style={pill(color)}>{status}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function MailScreenTwo() {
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
          Invoice proration question
        </span>
        <span style={pill("var(--amber)")}>support@</span>
      </div>
      <div
        style={{
          ...card,
          fontSize: "13.5px",
          lineHeight: "1.55",
          color: "var(--ink2)",
        }}
      >
        <div
          style={{
            fontFamily: mono,
            fontSize: "11px",
            color: "var(--ink3)",
            marginBottom: "6px",
          }}
        >
          From: billing@acme.io · 10:14
        </div>
        We added 4 seats mid-cycle—can you confirm the invoice breakdown?
      </div>
      <div
        style={{
          borderRadius: "12px",
          border: "1px dashed var(--amber)",
          background: "color-mix(in oklab, var(--amber) 10%, var(--tile2))",
          padding: "12px 14px",
          fontSize: "13px",
        }}
      >
        <div
          style={{
            fontFamily: mono,
            fontSize: "10px",
            color: "var(--amber)",
            textTransform: "uppercase",
            marginBottom: "4px",
          }}
        >
          Internal note · Team only
        </div>
        @Priya linked this to <strong>BIL-7</strong>—reply once the integer
        cents fix deploys.
      </div>
      <div style={{ display: "flex", gap: "8px" }}>
        <span
          style={{
            fontFamily: mono,
            fontSize: "11px",
            background: "var(--ink)",
            color: "var(--bg)",
            padding: "5px 12px",
            borderRadius: "999px",
          }}
        >
          Reply to customer
        </span>
        <span
          style={{
            fontFamily: mono,
            fontSize: "11px",
            border: "1px solid var(--line)",
            padding: "5px 12px",
            borderRadius: "999px",
          }}
        >
          Add internal note
        </span>
      </div>
    </div>
  );
}

export function MailScreenThree() {
  const rules = [
    [
      "To: support@",
      "Create Ticket + Assign Support",
      "Active",
      "var(--green)",
    ],
    ["To: hello@", "Assign Founders + Tag Cohort", "Active", "var(--cyan)"],
    ["To: jobs@", "Tag HR + Notify Mira", "Active", "var(--green)"],
  ] as const;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      <div style={{ fontSize: "16px", fontWeight: "600" }}>
        Routing &amp; aliases
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
        {rules.map(([cond, act, state, color]) => (
          <div
            key={cond}
            style={{
              ...card,
              display: "flex",
              flexDirection: "column",
              gap: "8px",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <span
                style={{
                  fontFamily: mono,
                  fontSize: "12px",
                  color: "var(--ink)",
                }}
              >
                {cond}
              </span>
              <span style={pill(color)}>{state}</span>
            </div>
            <div style={{ fontSize: "13px", color: "var(--ink2)" }}>
              → {act}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CalendarScreenOne() {
  const days = [
    ["Mon 15", "Sprint kickoff", "var(--cyan)"],
    ["Tue 16", "Design review", "var(--accent)"],
    ["Wed 17", "No meetings", "var(--ink3)"],
    ["Thu 18", "Product sync · Release v2", "var(--amber)"],
    ["Fri 19", "Q4 planning", "var(--green)"],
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
          October · Week 42
        </span>
        <span style={pill("var(--accent)")}>Thu 18 · Today</span>
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
          gap: "10px",
        }}
      >
        {days.map(([day, event, color], i) => (
          <div
            key={day}
            style={{
              ...card,
              padding: "12px 10px",
              borderColor: i === 3 ? "var(--accent)" : "var(--line2)",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
              minHeight: "120px",
            }}
          >
            <span
              style={{
                fontFamily: mono,
                fontSize: "11px",
                color: i === 3 ? "var(--accent)" : "var(--ink3)",
                fontWeight: i === 3 ? "600" : "400",
              }}
            >
              {day}
            </span>
            <div
              style={{
                background: "var(--tile2)",
                borderLeft: `3px solid ${color}`,
                borderRadius: "6px",
                padding: "6px 8px",
                fontSize: "12px",
                color: "var(--ink)",
              }}
            >
              {event}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CalendarScreenTwo() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div>
          <div style={{ fontSize: "16px", fontWeight: "600" }}>
            Product sync
          </div>
          <div
            style={{
              fontFamily: mono,
              fontSize: "11px",
              color: "var(--ink3)",
              marginTop: "2px",
            }}
          >
            Thu 10:00 · 25 min · 6 attendees
          </div>
        </div>
        <span style={pill("var(--cyan)")}>MTG-19</span>
      </div>
      <div
        style={{
          ...card,
          display: "flex",
          flexDirection: "column",
          gap: "8px",
          fontSize: "13px",
          color: "var(--ink2)",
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
          Agenda
        </div>
        <div>1. Review onboarding checklist v2 edge cases</div>
        <div>2. Sign off on guest sharing defaults</div>
      </div>
      <div
        style={{
          ...card,
          background: "var(--tile2)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <span style={{ fontSize: "13px" }}>
          Action: Skip step 4 for invited users
        </span>
        <span style={pill("var(--green)")}>→ KYR-142</span>
      </div>
    </div>
  );
}

export function CalendarScreenThree() {
  const layers = [
    ["Team meetings", "Recurring syncs & 1:1s", "var(--cyan)", true],
    [
      "Task due dates",
      "Assigned deadlines across projects",
      "var(--amber)",
      true,
    ],
    ["Project milestones", "Release windows & launches", "var(--accent)", true],
    [
      "HR approved leave",
      "Synced from HR time-off queue",
      "var(--green)",
      true,
    ],
  ] as const;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
      <div style={{ fontSize: "16px", fontWeight: "600" }}>Calendar layers</div>
      <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
        {layers.map(([name, desc, color]) => (
          <div
            key={name}
            style={{
              ...card,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "12px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span
                style={{
                  width: "10px",
                  height: "10px",
                  borderRadius: "99px",
                  background: color,
                }}
              />
              <div>
                <div style={{ fontSize: "14px", fontWeight: "500" }}>
                  {name}
                </div>
                <div style={{ fontSize: "12px", color: "var(--ink3)" }}>
                  {desc}
                </div>
              </div>
            </div>
            <span style={pill(color)}>Visible</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function TicketsScreenOne() {
  const rows = [
    [
      "P1",
      "var(--rose)",
      "SUP-88",
      "Invited users see an empty checklist",
      "1h 12m SLA",
      "→ KYR-142",
    ],
    [
      "P2",
      "var(--amber)",
      "SUP-91",
      "Export button missing on mobile",
      "3h 40m SLA",
      "Triage",
    ],
    [
      "P3",
      "var(--green)",
      "SUP-93",
      "Wrong time zone on due dates",
      "Closed",
      "Resolved",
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
          Support queue
        </span>
        <span style={pill("var(--rose)")}>1 urgent SLA</span>
      </div>
      <div style={{ ...card, padding: "4px 16px" }}>
        {rows.map(([sev, color, key, title, sla, link], idx) => (
          <div
            key={key}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              padding: "13px 0",
              borderTop: idx > 0 ? "1px solid var(--line2)" : "none",
            }}
          >
            <span style={pill(color)}>{sev}</span>
            <span
              style={{
                fontFamily: mono,
                fontSize: "11px",
                color: "var(--ink3)",
              }}
            >
              {key}
            </span>
            <span
              style={{
                flex: 1,
                minWidth: 0,
                fontSize: "13.5px",
                fontWeight: "500",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {title}
            </span>
            <span
              style={{
                fontFamily: mono,
                fontSize: "11px",
                color: "var(--ink3)",
                whiteSpace: "nowrap",
              }}
            >
              {sla}
            </span>
            <span style={pill(link.startsWith("→") ? "var(--accent)" : color)}>
              {link}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function TicketsScreenTwo() {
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
          Empty checklist on invite
        </span>
        <span style={pill("var(--rose)")}>P1 · SUP-88</span>
      </div>
      <div
        style={{
          ...card,
          fontSize: "13.5px",
          color: "var(--ink2)",
          lineHeight: "1.55",
        }}
      >
        Customer reported that teammates joining via invite link land on an
        empty checklist before project access syncs.
      </div>
      <div
        style={{
          ...card,
          background: "var(--tile2)",
          borderColor: "var(--accent)",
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
              fontSize: "10px",
              color: "var(--accent)",
              textTransform: "uppercase",
            }}
          >
            Linked engineering task
          </div>
          <div
            style={{ fontSize: "14px", fontWeight: "600", marginTop: "3px" }}
          >
            KYR-142 · Onboarding checklist
          </div>
          <div
            style={{ fontSize: "12px", color: "var(--ink3)", marginTop: "2px" }}
          >
            Support is auto-notified when KYR-142 moves to Done.
          </div>
        </div>
        <span style={pill("var(--amber)")}>In progress</span>
      </div>
    </div>
  );
}

export function TicketsScreenThree() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
      <div
        style={{
          ...card,
          background: "var(--tile2)",
          display: "flex",
          flexDirection: "column",
          gap: "10px",
        }}
      >
        <div style={{ fontSize: "15px", fontWeight: "600" }}>
          Northwind Help Center
        </div>
        <div
          style={{
            background: "var(--tile)",
            border: "1px solid var(--line)",
            borderRadius: "8px",
            padding: "8px 12px",
            fontSize: "12.5px",
            color: "var(--ink3)",
          }}
        >
          Search guides, billing, or check ticket status…
        </div>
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
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span style={{ fontSize: "13.5px", fontWeight: "600" }}>
            Portal tracker · SUP-88
          </span>
          <span style={pill("var(--cyan)")}>Fixing</span>
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, 1fr)",
            gap: "8px",
            fontFamily: mono,
            fontSize: "11px",
          }}
        >
          <span style={{ color: "var(--green)" }}>✓ Reported</span>
          <span style={{ color: "var(--cyan)", textAlign: "center" }}>
            ● Fixing
          </span>
          <span style={{ color: "var(--ink3)", textAlign: "right" }}>
            Resolved
          </span>
        </div>
      </div>
    </div>
  );
}
