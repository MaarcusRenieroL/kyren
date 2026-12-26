"use client";

import {
  Table,
  TableCaption,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@kyren/ui/shadcn/table";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { PrinterIcon } from "lucide-react";

import { useTrpcClient } from "@kyren/api/react";
import type { AppRouter } from "@kyren/api/server";
import { TRPCClientError } from "@trpc/client";
import type { inferRouterOutputs } from "@trpc/server";
import { Button } from "@kyren/ui/shadcn/button";
import { Skeleton } from "@kyren/ui/shadcn/skeleton";

import { formatMoney, formatPeriod } from "~/src/components/payroll/money";
import { isMissing, messageOf } from "~/src/components/tickets/labels";

type Payslip = inferRouterOutputs<AppRouter>["payroll"]["payslip"];

/** One payslip on its own page, laid out to print or save as a PDF. */
export default function PayslipPage() {
  const { id } = useParams<{ id: string }>();
  const trpc = useTrpcClient();
  const [slip, setSlip] = useState<Payslip | null>(null);
  const [problem, setProblem] = useState<{
    title: string;
    detail: string;
    retryable: boolean;
  } | null>(null);
  const requestIdRef = useRef(0);

  const load = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setSlip(null);
    setProblem(null);
    try {
      const result = await trpc.payroll.payslip.query({ id });
      if (requestIdRef.current !== reqId) return;
      setSlip(result);
    } catch (error: unknown) {
      if (requestIdRef.current !== reqId) return;
      const code =
        error instanceof TRPCClientError
          ? (error.data as { code?: string } | undefined)?.code
          : undefined;
      const readable = messageOf(error);

      setProblem(
        isMissing(error)
          ? {
              title: "Payslip not found",
              detail:
                "It may belong to someone else, or its pay run isn't approved yet.",
              retryable: false,
            }
          : code === "BAD_REQUEST"
            ? {
                title: "Invalid payslip link",
                detail: readable ?? "That payslip link doesn't look right.",
                retryable: false,
              }
            : {
                title: "This payslip can't be opened",
                detail: readable ?? "Check your connection and try again.",
                retryable: true,
              },
      );
    }
  }, [trpc, id]);

  useEffect(() => {
    void load();
  }, [load]);

  if (problem) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-3 p-6">
        <h1 className="text-xl font-semibold text-ink">{problem.title}</h1>
        <p className="text-sm text-ink-2">{problem.detail}</p>
        <div className="flex items-center gap-3">
          {problem.retryable ? (
            <Button size="sm" variant="outline" onClick={() => void load()}>
              Retry
            </Button>
          ) : null}
          <Link href="/payroll" className="text-sm underline">
            Back to payroll
          </Link>
        </div>
      </main>
    );
  }

  if (!slip) {
    return (
      <main
        className="mx-auto flex max-w-2xl flex-col gap-4 p-8"
        role="status"
        aria-label="Loading payslip"
      >
        <span className="sr-only">Loading payslip…</span>
        <Skeleton className="h-8 w-40 rounded-lg" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </main>
    );
  }

  const money = (minor: number) => formatMoney(minor, slip.currency);
  const rows: [string, string][] = [
    ["Base pay", money(slip.base)],
    ["Bonus", money(slip.bonus)],
    ["Gross pay", money(slip.gross)],
    [
      `Tax and contributions (${slip.deductionRateBps / 100}%)`,
      `−${money(slip.deductions)}`,
    ],
  ];

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 p-6 sm:p-8 print:p-0">
      <div className="flex items-center justify-between gap-3 print:hidden">
        <Link href="/payroll" className="text-sm text-ink-2 underline">
          Back to payroll
        </Link>
        <Button onClick={() => window.print()}>
          <PrinterIcon aria-hidden />
          Print or save as PDF
        </Button>
      </div>

      <div className="flex flex-col gap-6 rounded-xl border border-hairline bg-surface p-6 sm:p-8 print:border-0 print:p-0">
        <header className="flex flex-col gap-1 border-b border-hairline pb-6">
          <p className="text-sm text-ink-2">{slip.organization}</p>
          <h1 className="text-2xl font-semibold text-ink">Payslip</h1>
          <p className="text-sm text-ink-2">
            {slip.label}
            {slip.kind === "off_cycle" ? " (off-cycle)" : ""} ·{" "}
            {formatPeriod(slip.periodStart, slip.periodEnd)}
          </p>
        </header>

        <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
          <dt className="text-ink-2">Employee</dt>
          <dd className="text-ink">{slip.employeeName}</dd>
          {slip.jobTitle ? (
            <>
              <dt className="text-ink-2">Role</dt>
              <dd className="text-ink">{slip.jobTitle}</dd>
            </>
          ) : null}
          <dt className="text-ink-2">Status</dt>
          <dd className="capitalize text-ink">
            {slip.status}
            {slip.paidAt
              ? ` on ${new Date(slip.paidAt).toLocaleDateString()}`
              : ""}
          </dd>
        </dl>

        <Table className="w-full text-sm">
          <TableCaption className="sr-only">Pay for this period</TableCaption>
          <TableBody>
            {rows.map(([label, value]) => (
              <TableRow key={label} className="border-b border-hairline">
                <TableHead
                  scope="row"
                  className="px-0 py-2 text-left text-sm font-normal tracking-normal normal-case text-ink-2"
                >
                  {label}
                </TableHead>
                <TableCell className="py-2 text-right font-mono text-ink">
                  {value}
                </TableCell>
              </TableRow>
            ))}
            <TableRow>
              <TableHead
                scope="row"
                className="px-0 py-3 text-left text-sm font-semibold tracking-normal normal-case text-ink"
              >
                Net pay
              </TableHead>
              <TableCell className="py-3 text-right font-mono text-lg font-semibold text-ink">
                {money(slip.net)}
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>
    </main>
  );
}
