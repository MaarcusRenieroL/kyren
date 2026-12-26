"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Building2Icon,
  CalendarClockIcon,
  ListChecksIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  UploadIcon,
  UserCheckIcon,
  UsersIcon,
  XIcon,
} from "lucide-react";

import { useTrpcClient } from "@kyren/api/react";
import type { AppRouter } from "@kyren/api/server";
import type { inferRouterOutputs } from "@trpc/server";
import { EmptyState } from "@kyren/ui/components/empty-state";
import { PageHeader } from "@kyren/ui/components/page-header";
import { Button } from "@kyren/ui/shadcn/button";
import { Input } from "@kyren/ui/shadcn/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@kyren/ui/shadcn/select";
import { toastError, toastSuccess } from "@kyren/ui/index";

import { messageOf } from "../tickets/labels";
import { EmployeeChecklistDialog } from "./employee-checklist-dialog";
import { EmployeeDialog } from "./employee-dialog";
import { HrTabs } from "./hr-tabs";
import { EmployeeStatusBadge, InitialsAvatar } from "./hr-visuals";

export type Directory = inferRouterOutputs<AppRouter>["hr"]["directory"];
export type Person = Directory["people"][number];

const STATUS_FILTERS = [
  { value: "all", label: "All statuses" },
  { value: "active", label: "Active" },
  { value: "on_leave", label: "On leave" },
  { value: "leaving", label: "Leaving" },
  { value: "former", label: "Former" },
] as const;

export function HrDirectory() {
  const trpc = useTrpcClient();
  const [directory, setDirectory] = useState<Directory | null>(null);
  const [failed, setFailed] = useState(false);
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [editing, setEditing] = useState<Person | "new" | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [checklistPerson, setChecklistPerson] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const requestIdRef = useRef(0);

  const load = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setFailed(false);
    try {
      const result = await trpc.hr.directory.query();
      if (requestIdRef.current !== requestId) return;
      setDirectory(result);
    } catch {
      if (requestIdRef.current !== requestId) return;
      setFailed(true);
    }
  }, [trpc]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleSyncMembers() {
    if (syncing) return;
    setSyncing(true);
    try {
      const res = await trpc.hr.syncMembers.mutate();
      toastSuccess(
        `Synced ${res.created} workspace ${res.created === 1 ? "member" : "members"}.`,
      );
      await load();
    } catch (caught) {
      toastError(messageOf(caught) ?? "Couldn't sync workspace members.");
    } finally {
      setSyncing(false);
    }
  }

  const departments = useMemo(() => {
    if (!directory) return [];
    return Array.from(
      new Set(
        directory.people
          .map((p) => p.department)
          .filter((d): d is string => Boolean(d)),
      ),
    ).sort();
  }, [directory]);

  useEffect(() => {
    if (department !== "all" && !departments.includes(department)) {
      setDepartment("all");
    }
  }, [department, departments]);

  const stats = useMemo(() => {
    if (!directory) {
      return { total: 0, active: 0, onLeave: 0, departments: 0 };
    }
    const active = directory.people.filter((p) => p.status === "active").length;
    const onLeave = directory.people.filter(
      (p) => p.status === "on_leave",
    ).length;
    return {
      total: directory.people.length,
      active,
      onLeave,
      departments: departments.length,
    };
  }, [directory, departments.length]);

  const shown = useMemo(() => {
    if (!directory) return [];
    const needle = search.trim().toLowerCase();
    return directory.people.filter((person) => {
      if (department !== "all" && person.department !== department) {
        return false;
      }
      if (statusFilter !== "all" && person.status !== statusFilter) {
        return false;
      }
      if (!needle) return true;
      return [
        person.name,
        person.jobTitle,
        person.department ?? "",
        person.location ?? "",
        person.email ?? "",
        person.managerName ?? "",
      ]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });
  }, [directory, search, department, statusFilter]);

  const hasFilters =
    search.trim() !== "" || department !== "all" || statusFilter !== "all";

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="People"
        description="Company directory, reporting lines and time off."
        actions={
          directory?.canManage ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" asChild>
                <Link href="/hr/import">
                  <UploadIcon className="h-4 w-4" />
                  Import CSV
                </Link>
              </Button>
              {directory.people.length > 0 ? (
                <Button size="sm" onClick={() => setEditing("new")}>
                  <PlusIcon className="h-4 w-4" />
                  Add person
                </Button>
              ) : null}
            </div>
          ) : null
        }
      />

      <HrTabs />

      {directory?.canManage && directory.unlinkedCount > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-hairline bg-surface px-4 py-3">
          <p className="text-sm text-ink-muted">
            {directory.unlinkedCount} organization{" "}
            {directory.unlinkedCount === 1 ? "member isn't" : "members aren't"}{" "}
            in the directory yet.
          </p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={syncing}
            onClick={() => void handleSyncMembers()}
          >
            {syncing ? "Syncing..." : "Sync workspace members"}
          </Button>
        </div>
      ) : null}

      {directory && directory.people.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex items-center justify-between rounded-xl border border-hairline bg-surface px-4 py-3">
            <div>
              <p className="text-xs font-medium text-ink-muted">Total people</p>
              <p className="mt-1 text-2xl font-semibold tracking-tight text-ink">
                {stats.total}
              </p>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sunken text-ink-muted">
              <UsersIcon className="h-4 w-4" />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-hairline bg-surface px-4 py-3">
            <div>
              <p className="text-xs font-medium text-ink-muted">Active</p>
              <p className="mt-1 text-2xl font-semibold tracking-tight text-ink">
                {stats.active}
              </p>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-success-subtle text-success-text">
              <UserCheckIcon className="h-4 w-4" />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-hairline bg-surface px-4 py-3">
            <div>
              <p className="text-xs font-medium text-ink-muted">On time off</p>
              <p className="mt-1 text-2xl font-semibold tracking-tight text-ink">
                {stats.onLeave}
              </p>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-warning-subtle text-warning-text">
              <CalendarClockIcon className="h-4 w-4" />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-hairline bg-surface px-4 py-3">
            <div>
              <p className="text-xs font-medium text-ink-muted">Departments</p>
              <p className="mt-1 text-2xl font-semibold tracking-tight text-ink">
                {stats.departments}
              </p>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sunken text-ink-muted">
              <Building2Icon className="h-4 w-4" />
            </div>
          </div>
        </div>
      ) : null}

      {directory && directory.people.length > 0 ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-hairline bg-surface p-3">
          <div className="relative min-w-[220px] flex-1">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <Input
              aria-label="Search people"
              placeholder="Search by name, title, team, email..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="pl-9 pr-8"
            />
            {search ? (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearch("")}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-ink-muted hover:text-ink"
              >
                <XIcon className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>

          <div className="w-full sm:w-48">
            <Select
              aria-label="Filter by department"
              value={department}
              onValueChange={setDepartment}
            >
              <SelectTrigger>
                <SelectValue placeholder="All departments" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All departments</SelectItem>
                {departments.map((dept) => (
                  <SelectItem key={dept} value={dept}>
                    {dept}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="w-full sm:w-44">
            <Select
              aria-label="Filter by status"
              value={statusFilter}
              onValueChange={setStatusFilter}
            >
              <SelectTrigger>
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                {STATUS_FILTERS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <span className="ml-auto text-xs font-medium text-ink-muted">
            {shown.length} of {directory.people.length}
          </span>
        </div>
      ) : null}

      {failed ? (
        <div className="flex flex-col items-start gap-3 rounded-xl border border-danger/30 bg-surface p-5">
          <p className="text-sm text-ink-muted">
            Couldn&apos;t load the directory.
          </p>
          <Button size="sm" variant="outline" onClick={() => void load()}>
            Try again
          </Button>
        </div>
      ) : !directory ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div
              key={index}
              className="h-36 animate-pulse rounded-xl border border-hairline bg-surface p-4"
            />
          ))}
        </div>
      ) : directory.people.length === 0 ? (
        <EmptyState
          title="No one here yet"
          description="Add the first person or import a CSV from your HR system."
          action={
            directory.canManage ? (
              <Button size="sm" onClick={() => setEditing("new")}>
                <PlusIcon className="h-4 w-4" />
                Add person
              </Button>
            ) : null
          }
        />
      ) : shown.length === 0 ? (
        <EmptyState
          title="Nothing matches"
          description="Try a different search or clear your filters."
          action={
            hasFilters ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setSearch("");
                  setDepartment("all");
                  setStatusFilter("all");
                }}
              >
                Clear filters
              </Button>
            ) : null
          }
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((person) => {
            const canViewChecklist =
              directory.canManage || directory.myEmployeeId === person.id;

            return (
              <li
                key={person.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-hairline bg-surface p-4 transition-colors hover:border-primary/35"
              >
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-3">
                      <InitialsAvatar
                        name={person.name}
                        tone={
                          person.status === "on_leave" ? "accent" : "neutral"
                        }
                      />
                      <div className="min-w-0">
                        <p className="truncate font-medium text-ink">
                          {person.name}
                        </p>
                        <p className="truncate text-xs text-ink-muted">
                          {person.jobTitle || "No title"}
                        </p>
                      </div>
                    </div>
                    <EmployeeStatusBadge status={person.status} />
                  </div>

                  <div className="flex flex-col gap-1 text-xs text-ink-muted">
                    {person.department || person.location ? (
                      <p className="truncate">
                        {[person.department, person.location]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    ) : null}
                    {person.managerName ? (
                      <p className="truncate">
                        Reports to {person.managerName}
                      </p>
                    ) : null}
                    {person.email ? (
                      <p className="truncate text-ink-subtle">{person.email}</p>
                    ) : null}
                  </div>
                </div>

                {directory.canManage || canViewChecklist ? (
                  <div className="flex items-center justify-end gap-2 border-t border-hairline pt-2.5">
                    {canViewChecklist ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setChecklistPerson({
                            id: person.id,
                            name: person.name,
                          })
                        }
                      >
                        <ListChecksIcon className="h-3.5 w-3.5" />
                        {directory.canManage ? "Checklists" : "My checklists"}
                      </Button>
                    ) : null}
                    {directory.canManage ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        aria-label={`Edit ${person.name}`}
                        onClick={() => setEditing(person)}
                      >
                        <PencilIcon className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      <EmployeeDialog
        open={editing !== null}
        person={editing === "new" ? null : editing}
        people={directory?.people ?? []}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          void load();
        }}
      />

      <EmployeeChecklistDialog
        employee={checklistPerson}
        canManage={directory?.canManage ?? false}
        onClose={() => setChecklistPerson(null)}
      />
    </div>
  );
}
