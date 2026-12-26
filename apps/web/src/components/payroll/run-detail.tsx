"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeftIcon, DownloadIcon, RotateCcwIcon } from "lucide-react";

import { useTrpcClient } from "@kyren/api/react";
import type { AppRouter } from "@kyren/api/server";
import type { inferRouterOutputs } from "@trpc/server";
import { EmptyState } from "@kyren/ui/components/empty-state";
import { PageHeader } from "@kyren/ui/components/page-header";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@kyren/ui/shadcn/alert-dialog";
import { Button } from "@kyren/ui/shadcn/button";
import { Input } from "@kyren/ui/shadcn/input";
import { Skeleton } from "@kyren/ui/shadcn/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@kyren/ui/shadcn/table";
import { toast, toastError } from "@kyren/ui/index";

import { usePageCrumb } from "~/src/components/shell/breadcrumb-context";
import { useAsyncData } from "~/src/lib/use-async-data";

import { isMissing, messageOf } from "../tickets/labels";
import { formatMoney, formatPeriod, runTone, toMajor, toMinor } from "./money";

type Run = inferRouterOutputs<AppRouter>["payroll"]["run"];

const MAX_MINOR_UNITS = 1_000_000_000;

export function RunDetail({ id }: { id: string }) {
  const trpc = useTrpcClient();
  const router = useRouter();
  const [bonuses, setBonuses] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [confirmReopenOpen, setConfirmReopenOpen] = useState(false);

  const {
    data: run,
    status,
    error,
    reload,
  } = useAsyncData<Run>(() => trpc.payroll.run.query({ id }), [trpc, id]);

  usePageCrumb(`/payroll/${id}`, run?.label ?? "Pay run");

  async function act(
    action: () => Promise<unknown>,
    failure: string,
    done?: string,
  ) {
    if (busy) return;
    setBusy(true);
    try {
      await action();
      if (done) toast.success(done);
      reload();
    } catch (err) {
      toastError(failure, messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!run || busy) return;
    setBusy(true);
    try {
      await trpc.payroll.deleteRun.mutate({ id: run.id });
      setConfirmDeleteOpen(false);
      toast.success("Pay run deleted");
      router.push("/payroll");
    } catch (err) {
      toastError("Could not delete the pay run", messageOf(err));
      setBusy(false);
    }
  }

  async function handleReopen() {
    if (!run || busy) return;
    setConfirmReopenOpen(false);
    await act(
      () => trpc.payroll.reopenRun.mutate({ id: run.id }),
      "Could not reopen the pay run",
      "Pay run reopened as draft",
    );
  }

  if (status === "error" && !isMissing(error)) {
    const code = (error as { data?: { code?: string } } | null)?.data?.code;
    const isBadRequest = code === "BAD_REQUEST";

    return (
      <div className="p-6">
        <EmptyState
          title={isBadRequest ? "Invalid pay run" : "The pay run did not load"}
          description={
            messageOf(error) ?? "Check your connection and try again."
          }
          action={
            isBadRequest ? (
              <Button asChild>
                <Link href="/payroll">Back to payroll</Link>
              </Button>
            ) : (
              <Button onClick={reload}>Retry</Button>
            )
          }
        />
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="p-6">
        <EmptyState
          title="Pay run not found"
          description="It may have been deleted, or you may not have access."
          action={
            <Button asChild>
              <Link href="/payroll">Back to payroll</Link>
            </Button>
          }
        />
      </div>
    );
  }

  if (!run) {
    return (
      <div
        className="flex flex-col gap-4 p-6"
        role="status"
        aria-label="Loading pay run"
      >
        <span className="sr-only">Loading pay run…</span>
        <Skeleton className="h-16 rounded-xl" />
        <div className="grid gap-3 sm:grid-cols-4">
          <Skeleton className="h-16 rounded-xl" />
          <Skeleton className="h-16 rounded-xl" />
          <Skeleton className="h-16 rounded-xl" />
          <Skeleton className="h-16 rounded-xl" />
        </div>
        <Skeleton className="h-56 rounded-xl" />
      </div>
    );
  }

  async function exportCsv() {
    if (!run || exporting) return;
    setExporting(true);
    try {
      // The server builds the file so every download is recorded.
      const file = await trpc.payroll.exportRun.mutate({ id: run.id });
      const url = URL.createObjectURL(
        new Blob([file.csv], { type: "text/csv;charset=utf-8" }),
      );
      const link = document.createElement("a");

      link.href = url;
      link.download = file.filename;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      toastError("Could not export the pay run.", messageOf(err));
    } finally {
      setExporting(false);
    }
  }

  const editable = run.status === "draft" && run.canManage;
  const currency = run.lines[0]?.currency ?? "USD";
  const gross = run.lines.reduce(
    (sum, line) => sum + line.base + line.bonus,
    0,
  );
  const total = run.lines.reduce((sum, line) => sum + line.net, 0);
  const deductions = run.lines.reduce((sum, line) => sum + line.deductions, 0);

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-6">
      <PageHeader
        breadcrumbs={
          <Link
            href="/payroll"
            className="inline-flex items-center gap-1 text-sm text-ink-2 hover:underline"
          >
            <ArrowLeftIcon className="size-3.5" aria-hidden />
            Payroll
          </Link>
        }
        title={run.label}
        meta={
          <div className="flex flex-wrap items-center gap-1.5">
            {run.kind === "off_cycle" ? (
              <span className="rounded-full border border-hairline px-2 py-0.5 text-xs text-ink-2">
                Off-cycle
              </span>
            ) : null}
            <span
              className={`rounded-full px-2 py-0.5 text-xs capitalize ${runTone[run.status]}`}
            >
              {run.status}
            </span>
            {run.approvedAt ? (
              <span className="text-xs text-ink-2">
                Approved {new Date(run.approvedAt).toLocaleDateString()}
              </span>
            ) : null}
            {run.paidAt ? (
              <span className="text-xs text-ink-2">
                · Paid {new Date(run.paidAt).toLocaleDateString()}
              </span>
            ) : null}
          </div>
        }
        description={`${formatPeriod(run.periodStart, run.periodEnd)} · ${run.deductionRateBps / 100}% held back as tax and contributions`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {run.status === "draft" ? null : (
              <Button
                variant="outline"
                disabled={exporting}
                onClick={() => void exportCsv()}
              >
                <DownloadIcon aria-hidden />
                Export CSV
              </Button>
            )}
            {run.status === "draft" && run.canManage ? (
              <Button
                variant="ghost"
                disabled={busy}
                onClick={() => setConfirmDeleteOpen(true)}
              >
                Delete
              </Button>
            ) : null}
            {run.status === "draft" &&
            run.canApprove &&
            run.approvalNeedsSomeoneElse ? (
              <p className="max-w-56 text-xs text-ink-2">
                Another admin approves this run: you created or changed it.
              </p>
            ) : null}
            {run.status === "draft" &&
            run.canApprove &&
            !run.approvalNeedsSomeoneElse ? (
              <Button
                disabled={busy}
                onClick={() =>
                  void act(
                    () => trpc.payroll.approveRun.mutate({ id: run.id }),
                    "Could not approve",
                    "Pay run approved",
                  )
                }
              >
                Approve
              </Button>
            ) : null}
            {run.status === "approved" && run.canApprove ? (
              <>
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() => setConfirmReopenOpen(true)}
                >
                  <RotateCcwIcon className="h-3.5 w-3.5" aria-hidden />
                  Reopen as draft
                </Button>
                <Button
                  disabled={busy}
                  onClick={() =>
                    void act(
                      () => trpc.payroll.markPaid.mutate({ id: run.id }),
                      "Could not mark as paid",
                      "Marked as paid",
                    )
                  }
                >
                  Mark as paid
                </Button>
              </>
            ) : null}
          </div>
        }
      />

      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["People", String(run.lines.length)],
          ["Gross pay", formatMoney(gross, currency)],
          ["Deductions", formatMoney(deductions, currency)],
          ["Net to pay", formatMoney(total, currency)],
        ].map(([label, value]) => (
          <div
            key={label}
            className="rounded-xl border border-hairline bg-surface p-4"
          >
            <dt className="text-xs text-ink-2">{label}</dt>
            <dd className="mt-1 font-mono text-lg text-ink">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="overflow-x-auto rounded-xl border border-hairline bg-surface">
        <Table className="w-full min-w-[34rem] text-sm">
          <TableHeader>
            <TableRow className="border-b border-hairline text-left text-xs text-ink-2">
              <TableHead className="px-3 py-2 font-medium">Employee</TableHead>
              <TableHead className="px-3 py-2 text-right font-medium">
                Base
              </TableHead>
              <TableHead className="px-3 py-2 text-right font-medium">
                Bonus
              </TableHead>
              <TableHead className="px-3 py-2 text-right font-medium">
                Deductions
              </TableHead>
              <TableHead className="px-3 py-2 text-right font-medium">
                Net
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="divide-y divide-hairline">
            {run.lines.map((line) => (
              <TableRow key={line.id}>
                <TableCell className="px-3 py-2 text-ink">
                  {run.status === "draft" ? (
                    line.employeeName
                  ) : (
                    <Link
                      href={`/payslip/${line.id}`}
                      className="underline-offset-2 hover:underline"
                    >
                      {line.employeeName}
                    </Link>
                  )}
                </TableCell>
                <TableCell className="px-3 py-2 text-right font-mono">
                  {formatMoney(line.base, line.currency)}
                </TableCell>
                <TableCell className="px-3 py-2 text-right font-mono">
                  {editable ? (
                    <form
                      noValidate
                      className="flex items-center justify-end gap-2"
                      onSubmit={(event) => {
                        event.preventDefault();
                        const raw = bonuses[line.id];
                        const value =
                          raw === undefined || raw.trim() === ""
                            ? NaN
                            : Number(raw.trim());

                        if (!Number.isFinite(value) || value < 0) {
                          return toastError(
                            "Enter a bonus",
                            "Use a number such as 500.",
                          );
                        }

                        const minor = toMinor(value, line.currency);
                        if (
                          !Number.isFinite(minor) ||
                          minor > MAX_MINOR_UNITS
                        ) {
                          return toastError(
                            "Bonus is too large",
                            "Enter an amount within the supported payroll limit.",
                          );
                        }

                        void act(async () => {
                          await trpc.payroll.setBonus.mutate({
                            payslipId: line.id,
                            bonus: minor,
                          });
                          setBonuses((current) => {
                            const next = { ...current };
                            delete next[line.id];
                            return next;
                          });
                        }, "Could not set the bonus");
                      }}
                    >
                      <Input
                        aria-label={`Bonus for ${line.employeeName}`}
                        inputMode="decimal"
                        className="w-20 text-right"
                        value={
                          bonuses[line.id] ??
                          String(toMajor(line.bonus, line.currency))
                        }
                        onChange={(e) =>
                          setBonuses((current) => ({
                            ...current,
                            [line.id]: e.target.value,
                          }))
                        }
                      />
                      <Button
                        type="submit"
                        size="sm"
                        variant="outline"
                        disabled={busy || bonuses[line.id] === undefined}
                      >
                        Set
                      </Button>
                    </form>
                  ) : (
                    formatMoney(line.bonus, line.currency)
                  )}
                </TableCell>
                <TableCell className="px-3 py-2 text-right font-mono">
                  {formatMoney(line.deductions, line.currency)}
                </TableCell>
                <TableCell className="px-3 py-2 text-right font-mono font-medium text-ink">
                  {formatMoney(line.net, line.currency)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <AlertDialog open={confirmDeleteOpen} onOpenChange={setConfirmDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {run.label}?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes the draft pay run and all its draft
              lines.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              onClick={() => void handleDelete()}
              className="bg-danger text-on-danger hover:bg-danger/90"
            >
              {busy ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmReopenOpen} onOpenChange={setConfirmReopenOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reopen {run.label} as draft?</AlertDialogTitle>
            <AlertDialogDescription>
              This returns the approved run to draft so bonuses can be edited.
              It will require approval again before payment.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              onClick={() => void handleReopen()}
            >
              {busy ? "Reopening..." : "Reopen"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
