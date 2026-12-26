"use client";

import Link from "next/link";

import { useTrpcClient } from "@kyren/api/react";
import { EmptyState } from "@kyren/ui/components/empty-state";
import { Button } from "@kyren/ui/shadcn/button";
import { Skeleton } from "@kyren/ui/shadcn/skeleton";

import { useAsyncData } from "~/src/lib/use-async-data";

import { formatMoney, formatPeriod, runTone } from "../money";
import type { Mine } from "./payroll-types";

export function MineTab() {
  const trpc = useTrpcClient();
  const {
    data: slips,
    status,
    reload,
  } = useAsyncData<Mine>(() => trpc.payroll.mine.query(), [trpc]);

  if (status === "error") {
    return (
      <EmptyState
        title="Payslips did not load"
        description="Check your connection and try again."
        action={<Button onClick={reload}>Retry</Button>}
      />
    );
  }

  if (!slips) {
    return (
      <div
        className="flex flex-col gap-2"
        role="status"
        aria-label="Loading payslips"
      >
        <span className="sr-only">Loading payslips…</span>
        <Skeleton className="h-16 rounded-xl" />
        <Skeleton className="h-16 rounded-xl" />
      </div>
    );
  }

  if (!slips.length) {
    return (
      <EmptyState
        title="No payslips yet"
        description="Your payslips appear here once a pay run that includes you is approved."
      />
    );
  }

  return (
    <ul className="divide-y divide-hairline rounded-xl border border-hairline bg-surface">
      {slips.map((slip) => (
        <li
          key={slip.id}
          className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3"
        >
          <div className="min-w-0 flex-[1_1_14rem]">
            <p className="truncate font-medium text-ink">{slip.label}</p>
            <p className="text-sm text-ink-2">
              {formatPeriod(slip.periodStart, slip.periodEnd)} · gross{" "}
              {formatMoney(slip.base + slip.bonus, slip.currency)} · deductions{" "}
              {formatMoney(slip.deductions, slip.currency)}
            </p>
          </div>
          <span className="font-mono text-sm text-ink">
            {formatMoney(slip.net, slip.currency)}
          </span>
          <span
            className={`rounded-full px-2 py-0.5 text-xs capitalize ${runTone[slip.status]}`}
          >
            {slip.status}
          </span>
          <Link
            href={`/payslip/${slip.id}`}
            className="text-sm underline"
            aria-label={`Payslip for ${slip.label}`}
          >
            Payslip
          </Link>
        </li>
      ))}
    </ul>
  );
}
