"use client";

import { useCallback, useEffect, useState } from "react";
import { useTrpcClient } from "@kyren/api/react";
import { EmptyState } from "@kyren/ui/components/empty-state";
import { Button } from "@kyren/ui/shadcn/button";
import { Input } from "@kyren/ui/shadcn/input";
import { NativeSelect } from "@kyren/ui/shadcn/native-select";
import { toast, toastError } from "@kyren/ui/index";

import { messageOf } from "../../tickets/labels";
import { formatMoney, toMajor, toMinor } from "../money";
import type { Salaries } from "./payroll-types";
import { SalaryHistory } from "./salary-history";

const CURRENCIES = [
  "USD",
  "EUR",
  "GBP",
  "CAD",
  "AUD",
  "JPY",
  "CHF",
  "INR",
  "SGD",
  "NZD",
] as const;

export function SalariesTab() {
  const trpc = useTrpcClient();
  const [data, setData] = useState<Salaries | null>(null);
  const [failed, setFailed] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [currencies, setCurrencies] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    try {
      setData(await trpc.payroll.salaries.query());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [trpc]);

  useEffect(() => {
    void load();
  }, [load]);

  async function save(person: Salaries["people"][number]) {
    const baseCurrency = person.currency ?? "USD";
    const currency = currencies[person.id] ?? baseCurrency;
    const raw =
      drafts[person.id] ??
      (person.annualSalary !== null
        ? String(toMajor(person.annualSalary, baseCurrency))
        : "");
    const value = raw.trim() === "" ? NaN : Number(raw.trim());

    if (!Number.isFinite(value) || value < 0) {
      return toastError("Enter a salary", "Use a number such as 60000.");
    }

    try {
      await trpc.payroll.setSalary.mutate({
        employeeId: person.id,
        annualSalary: toMinor(value, currency),
        currency,
      });
      setDrafts((current) => {
        const next = { ...current };
        delete next[person.id];
        return next;
      });
      setCurrencies((current) => {
        const next = { ...current };
        delete next[person.id];
        return next;
      });
      toast.success("Salary saved");
      await load();
    } catch (error) {
      toastError("Could not save the salary", messageOf(error));
    }
  }

  if (failed)
    return (
      <EmptyState
        title="Salaries did not load"
        description="Check your connection and try again."
        action={<Button onClick={() => void load()}>Retry</Button>}
      />
    );

  if (!data)
    return (
      <p role="status" className="text-sm text-ink-2">
        Loading salaries…
      </p>
    );

  if (!data.people.length)
    return (
      <EmptyState
        title="No employees yet"
        description="Add people in HR, then set what they are paid here."
      />
    );

  return (
    <ul className="divide-y divide-hairline rounded-xl border border-hairline">
      {data.people.map((person) => {
        const draft = drafts[person.id];
        const baseCurrency = person.currency ?? "USD";
        const currency = currencies[person.id] ?? baseCurrency;
        const currencyOptions = CURRENCIES.includes(
          baseCurrency as (typeof CURRENCIES)[number],
        )
          ? CURRENCIES
          : [baseCurrency, ...CURRENCIES];
        const dirty =
          draft !== undefined ||
          (currencies[person.id] !== undefined &&
            currencies[person.id] !== baseCurrency);

        return (
          <li
            key={person.id}
            className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3"
          >
            <div className="min-w-0 flex-[1_1_14rem]">
              <p className="truncate font-medium text-ink">{person.name}</p>
              <p className="text-sm text-ink-2">
                {person.jobTitle || "No title"}
              </p>
            </div>
            {data.canManage ? (
              <form
                className="flex items-center gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  void save(person);
                }}
              >
                <Input
                  aria-label={`Annual salary for ${person.name}`}
                  inputMode="decimal"
                  className="w-32"
                  placeholder="Not set"
                  value={
                    draft ??
                    (person.annualSalary !== null
                      ? String(toMajor(person.annualSalary, baseCurrency))
                      : "")
                  }
                  onChange={(e) =>
                    setDrafts((current) => ({
                      ...current,
                      [person.id]: e.target.value,
                    }))
                  }
                />
                <NativeSelect
                  aria-label={`Currency for ${person.name}`}
                  value={currency}
                  className="w-20"
                  onChange={(e) =>
                    setCurrencies((current) => ({
                      ...current,
                      [person.id]: e.target.value,
                    }))
                  }
                >
                  {currencyOptions.map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </NativeSelect>
                <Button
                  type="submit"
                  size="sm"
                  variant="outline"
                  disabled={!dirty}
                >
                  Save
                </Button>
              </form>
            ) : (
              <span className="font-mono text-sm text-ink">
                {person.annualSalary !== null
                  ? formatMoney(person.annualSalary, person.currency ?? "USD")
                  : "Not set"}
              </span>
            )}
            {person.annualSalary !== null ? (
              <SalaryHistory employeeId={person.id} name={person.name} />
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
