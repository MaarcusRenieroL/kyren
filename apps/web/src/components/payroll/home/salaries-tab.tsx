"use client";

import { useMemo, useState } from "react";
import { LandmarkIcon, SearchIcon, XIcon } from "lucide-react";

import { useTrpcClient } from "@kyren/api/react";
import { EmptyState } from "@kyren/ui/components/empty-state";
import { Button } from "@kyren/ui/shadcn/button";
import { Input } from "@kyren/ui/shadcn/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@kyren/ui/shadcn/select";
import { Skeleton } from "@kyren/ui/shadcn/skeleton";
import { toast, toastError } from "@kyren/ui/index";

import { useAsyncData } from "~/src/lib/use-async-data";

import { messageOf } from "../../tickets/labels";
import { formatMoney, toMajor, toMinor } from "../money";
import { BankDetailsDialog } from "./bank-details-dialog";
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

const MAX_MINOR_UNITS = 1_000_000_000;

export function SalariesTab() {
  const trpc = useTrpcClient();
  const { data, status, reload } = useAsyncData<Salaries>(
    () => trpc.payroll.salaries.query(),
    [trpc],
  );
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [currencies, setCurrencies] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [bankTarget, setBankTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);

  const shown = useMemo(() => {
    if (!data) return [];
    const needle = search.trim().toLowerCase();
    if (!needle) return data.people;
    return data.people.filter((person) =>
      [person.name, person.jobTitle].join(" ").toLowerCase().includes(needle),
    );
  }, [data, search]);

  const configuredCount = useMemo(
    () => data?.people.filter((p) => p.annualSalary !== null).length ?? 0,
    [data],
  );

  async function save(person: Salaries["people"][number]) {
    if (savingId) return;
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

    const minor = toMinor(value, currency);
    if (!Number.isFinite(minor) || minor > MAX_MINOR_UNITS) {
      return toastError(
        "Salary is too large",
        "Enter an amount within the supported payroll limit.",
      );
    }

    setSavingId(person.id);
    try {
      await trpc.payroll.setSalary.mutate({
        employeeId: person.id,
        annualSalary: minor,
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
      reload();
    } catch (error) {
      toastError("Could not save the salary", messageOf(error));
    } finally {
      setSavingId(null);
    }
  }

  if (status === "error") {
    return (
      <EmptyState
        title="Salaries did not load"
        description="Check your connection and try again."
        action={<Button onClick={reload}>Retry</Button>}
      />
    );
  }

  if (!data) {
    return (
      <div
        className="flex flex-col gap-3"
        role="status"
        aria-label="Loading salaries"
      >
        <span className="sr-only">Loading salaries…</span>
        <div className="grid gap-3 sm:grid-cols-2">
          <Skeleton className="h-16 rounded-xl" />
          <Skeleton className="h-16 rounded-xl" />
        </div>
        <Skeleton className="h-48 rounded-xl" />
      </div>
    );
  }

  if (!data.people.length) {
    return (
      <EmptyState
        title="No employees yet"
        description="Add people in HR, then set what they are paid here."
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-hairline bg-surface px-4 py-3">
          <p className="text-xs font-medium text-ink-2">Configured salaries</p>
          <p className="mt-1 font-mono text-lg font-semibold text-ink">
            {configuredCount} of {data.people.length}
          </p>
        </div>
        <div className="rounded-xl border border-hairline bg-surface px-4 py-3">
          <p className="text-xs font-medium text-ink-2">Unconfigured</p>
          <p className="mt-1 font-mono text-lg font-semibold text-ink">
            {data.people.length - configuredCount}
          </p>
        </div>
      </div>

      <div className="relative">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-2" />
        <Input
          aria-label="Search employees"
          placeholder="Search by name or title..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9 pr-8"
        />
        {search ? (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => setSearch("")}
            className="absolute top-1/2 right-2.5 -translate-y-1/2 text-ink-2 hover:text-ink"
          >
            <XIcon className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>

      {shown.length === 0 ? (
        <EmptyState
          title="Nothing matches"
          description="Try a different name or clear the search."
          action={
            <Button size="sm" variant="outline" onClick={() => setSearch("")}>
              Clear search
            </Button>
          }
        />
      ) : (
        <ul className="divide-y divide-hairline rounded-xl border border-hairline bg-surface">
          {shown.map((person) => {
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
            const isSaving = savingId === person.id;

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
                    noValidate
                    className="flex flex-wrap items-center gap-2"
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
                    <div className="w-24">
                      <Select
                        aria-label={`Currency for ${person.name}`}
                        value={currency}
                        onValueChange={(value) =>
                          setCurrencies((current) => ({
                            ...current,
                            [person.id]: value,
                          }))
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {currencyOptions.map((code) => (
                            <SelectItem key={code} value={code}>
                              {code}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <Button
                      type="submit"
                      size="sm"
                      variant="outline"
                      disabled={!dirty || savingId !== null}
                    >
                      {isSaving ? "Saving..." : "Save"}
                    </Button>
                  </form>
                ) : (
                  <span className="font-mono text-sm text-ink">
                    {person.annualSalary !== null
                      ? formatMoney(
                          person.annualSalary,
                          person.currency ?? "USD",
                        )
                      : "Not set"}
                  </span>
                )}

                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    setBankTarget({ id: person.id, name: person.name })
                  }
                >
                  <LandmarkIcon className="h-3.5 w-3.5" aria-hidden />
                  Bank details
                </Button>

                <SalaryHistory employeeId={person.id} name={person.name} />
              </li>
            );
          })}
        </ul>
      )}

      <BankDetailsDialog
        employee={bankTarget}
        canManage={data.canManage}
        canApprove={data.canApprove}
        onClose={() => setBankTarget(null)}
      />
    </div>
  );
}
