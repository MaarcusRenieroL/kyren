"use client";

import { Button } from "@kyren/ui/shadcn/button";
import { useState } from "react";
import { PageHeader } from "@kyren/ui/components/page-header";

import { MineTab } from "./home/mine-tab";
import type { Tab } from "./home/payroll-types";
import { RunsTab } from "./home/runs-tab";
import { SalariesTab } from "./home/salaries-tab";

export function PayrollHome({
  canViewAll,
  canViewOwn,
}: {
  canViewAll: boolean;
  canViewOwn: boolean;
}) {
  const [tab, setTab] = useState<Tab>(canViewAll ? "runs" : "mine");
  const tabs: { id: Tab; label: string }[] = [
    ...(canViewAll
      ? [
          { id: "runs" as const, label: "Pay runs" },
          { id: "salaries" as const, label: "Salaries" },
        ]
      : []),
    ...(canViewOwn ? [{ id: "mine" as const, label: "My payslips" }] : []),
  ];

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-6">
      <PageHeader
        title="Payroll"
        description="Pay runs built from employee records, approved before anyone is paid."
      />
      <div
        role="tablist"
        aria-label="Payroll sections"
        className="flex gap-1 border-b border-hairline"
      >
        {tabs.map((item, index) => (
          <Button
            variant="custom"
            key={item.id}
            id={`payroll-tab-${item.id}`}
            role="tab"
            aria-selected={tab === item.id}
            aria-controls={
              tab === item.id ? `payroll-panel-${item.id}` : undefined
            }
            tabIndex={tab === item.id ? 0 : -1}
            onClick={() => setTab(item.id)}
            onKeyDown={(event) => {
              let nextIndex: number | null = null;

              if (event.key === "ArrowRight") {
                nextIndex = (index + 1) % tabs.length;
              } else if (event.key === "ArrowLeft") {
                nextIndex = (index - 1 + tabs.length) % tabs.length;
              } else if (event.key === "Home") {
                nextIndex = 0;
              } else if (event.key === "End") {
                nextIndex = tabs.length - 1;
              }

              if (nextIndex === null) return;
              const next = tabs[nextIndex];

              if (!next) return;
              event.preventDefault();
              setTab(next.id);
              document.getElementById(`payroll-tab-${next.id}`)?.focus();
            }}
            className={`-mb-px rounded-none border-b-2 px-3 py-2 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring ${
              tab === item.id
                ? "border-primary font-medium text-ink"
                : "border-transparent text-ink-2 hover:border-hairline-strong hover:text-ink"
            }`}
          >
            {item.label}
          </Button>
        ))}
      </div>
      <div
        role="tabpanel"
        id={`payroll-panel-${tab}`}
        aria-labelledby={`payroll-tab-${tab}`}
      >
        {tab === "runs" ? <RunsTab /> : null}
        {tab === "salaries" ? <SalariesTab /> : null}
        {tab === "mine" ? <MineTab /> : null}
      </div>
    </div>
  );
}
