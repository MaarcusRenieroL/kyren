"use client";

import { useCallback, useRef, useState } from "react";

import { useTrpcClient } from "@kyren/api/react";
import { Button } from "@kyren/ui/shadcn/button";
import { toastError } from "@kyren/ui/index";

import { messageOf } from "../../tickets/labels";
import { formatMoney } from "../money";

/** Past salaries for one person, loaded when opened. */
export function SalaryHistory({
  employeeId,
  name,
}: {
  employeeId: string;
  name: string;
}) {
  const trpc = useTrpcClient();
  const [rows, setRows] = useState<Awaited<
    ReturnType<typeof trpc.payroll.salaryHistory.query>
  > | null>(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const requestIdRef = useRef(0);

  const load = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setLoading(true);
    setFailed(false);
    try {
      const result = await trpc.payroll.salaryHistory.query({ employeeId });
      if (requestIdRef.current !== reqId) return;
      setRows(result);
    } catch (error) {
      if (requestIdRef.current !== reqId) return;
      setFailed(true);
      toastError("Could not load the salary history.", messageOf(error));
    } finally {
      if (requestIdRef.current === reqId) {
        setLoading(false);
      }
    }
  }, [trpc, employeeId]);

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next) {
      void load();
    } else {
      requestIdRef.current += 1;
    }
  }

  return (
    <div className="basis-full">
      <Button
        size="sm"
        variant="ghost"
        aria-expanded={open}
        aria-label={`Salary history for ${name}`}
        onClick={toggle}
      >
        History
      </Button>
      {open && loading ? (
        <p role="status" className="mt-1 text-sm text-ink-2">
          Loading history…
        </p>
      ) : null}
      {open && !loading && failed ? (
        <div className="mt-1 flex items-center gap-2 text-sm text-ink-2">
          <span>Could not load history.</span>
          <Button size="sm" variant="outline" onClick={() => void load()}>
            Retry
          </Button>
        </div>
      ) : null}
      {open && !loading && !failed && rows && rows.length === 0 ? (
        <p className="mt-1 text-sm text-ink-2">No changes recorded yet.</p>
      ) : null}
      {open && !loading && !failed && rows && rows.length > 0 ? (
        <ul className="mt-1 flex flex-col gap-1 text-sm text-ink-2">
          {rows.map((row) => (
            <li key={row.id} className="flex flex-wrap gap-x-3">
              <span className="font-mono text-ink">
                {formatMoney(row.annualSalary, row.currency)}
              </span>
              <span>{new Date(row.at).toLocaleDateString()}</span>
              <span>{row.changedBy ? `by ${row.changedBy}` : ""}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
