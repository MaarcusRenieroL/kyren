"use client";

import { type FormEvent, useEffect, useState } from "react";

import { useTrpcClient } from "@kyren/api/react";
import type { AppRouter } from "@kyren/api/server";
import type { inferRouterOutputs } from "@trpc/server";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@kyren/ui/shadcn/dialog";
import { Input } from "@kyren/ui/shadcn/input";
import { Label } from "@kyren/ui/shadcn/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@kyren/ui/shadcn/select";
import { toastError, toastSuccess } from "@kyren/ui/index";

import { messageOf } from "../tickets/labels";

type Directory = inferRouterOutputs<AppRouter>["hr"]["directory"];
type Person = Directory["people"][number];
type UnlinkedMember =
  inferRouterOutputs<AppRouter>["hr"]["unlinkedMembers"][number];

const NONE_VALUE = "__none__";

const STATUS_OPTIONS = [
  { value: "active", label: "Active" },
  { value: "on_leave", label: "On leave" },
  { value: "leaving", label: "Leaving" },
  { value: "former", label: "Former" },
] as const;

const ACCRUAL_OPTIONS = [
  { value: "upfront", label: "All on 1 January" },
  { value: "monthly", label: "A twelfth each month" },
] as const;

function isValidHalfDayIncrement(raw: string): boolean {
  const value = Number(raw);
  return (
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 365 &&
    Math.round(value * 2) === value * 2
  );
}

export function EmployeeDialog({
  open,
  person,
  people,
  onClose,
  onSaved,
}: {
  open: boolean;
  person: Person | null;
  people: Person[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const trpc = useTrpcClient();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [department, setDepartment] = useState("");
  const [location, setLocation] = useState("");
  const [status, setStatus] = useState<
    "active" | "on_leave" | "leaving" | "former"
  >("active");
  const [managerId, setManagerId] = useState("");
  const [memberId, setMemberId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [annualLeaveDays, setAnnualLeaveDays] = useState("20");
  const [carryOverDays, setCarryOverDays] = useState("0");
  const [accrual, setAccrual] = useState<"upfront" | "monthly">("upfront");

  const [members, setMembers] = useState<UnlinkedMember[]>([]);
  const [membersError, setMembersError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmRemoveOpen, setConfirmRemoveOpen] = useState(false);

  useEffect(() => {
    if (!open) {
      setConfirmRemoveOpen(false);
      return;
    }

    setName(person?.name ?? "");
    setEmail(person?.email ?? "");
    setJobTitle(person?.jobTitle ?? "");
    setDepartment(person?.department ?? "");
    setLocation(person?.location ?? "");
    setStatus(
      (person?.status as "active" | "on_leave" | "leaving" | "former") ??
        "active",
    );
    setManagerId(person?.managerId ?? "");
    setMemberId(person?.memberId ?? "");
    setStartDate(person?.startDate ?? "");
    setEndDate(person?.endDate ?? "");
    setAnnualLeaveDays(String(person?.annualLeaveDays ?? 20));
    setCarryOverDays(String(person?.annualLeaveCarryOverDays ?? 0));
    setAccrual(
      (person?.annualLeaveAccrual as "upfront" | "monthly") ?? "upfront",
    );
    setError(null);
    setMembersError(null);
  }, [open, person]);

  useEffect(() => {
    if (!open) {
      setMembers([]);
      return;
    }
    let cancelled = false;
    void trpc.hr.unlinkedMembers
      .query()
      .then((list) => {
        if (!cancelled) setMembers(list);
      })
      .catch(() => {
        if (!cancelled) {
          setMembers([]);
          setMembersError("Couldn't load unlinked workspace accounts.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open, trpc]);

  const managerChoices = people.filter(
    (candidate) => candidate.id !== person?.id && candidate.status !== "former",
  );

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("A name is required.");
      return;
    }
    if (startDate && endDate && endDate < startDate) {
      setError("End date can't be before start date.");
      return;
    }
    if (!isValidHalfDayIncrement(annualLeaveDays)) {
      setError("Annual leave must be between 0 and 365 in 0.5-day steps.");
      return;
    }
    if (!isValidHalfDayIncrement(carryOverDays)) {
      setError(
        "Carried over leave must be between 0 and 365 in 0.5-day steps.",
      );
      return;
    }

    setBusy(true);
    setError(null);

    const payload = {
      name: trimmedName,
      email: email.trim() || null,
      jobTitle: jobTitle.trim(),
      department: department.trim() || null,
      location: location.trim() || null,
      status,
      managerId: managerId || null,
      memberId: memberId || null,
      startDate: startDate || null,
      endDate: endDate || null,
      annualLeaveDays: Number(annualLeaveDays),
      annualLeaveCarryOverDays: Number(carryOverDays),
      annualLeaveAccrual: accrual,
    };

    try {
      if (person) {
        await trpc.hr.update.mutate({ id: person.id, data: payload });
        toastSuccess("Person updated.");
      } else {
        await trpc.hr.create.mutate(payload);
        toastSuccess("Person added.");
      }
      onSaved();
    } catch (caught) {
      setError(messageOf(caught) ?? "Couldn't save person.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove() {
    if (!person || busy) return;
    setBusy(true);
    setError(null);
    try {
      await trpc.hr.remove.mutate({ id: person.id });
      toastSuccess("Person removed.");
      setConfirmRemoveOpen(false);
      onSaved();
    } catch (caught) {
      const msg = messageOf(caught) ?? "Couldn't remove person.";
      setError(msg);
      toastError(msg);
      setConfirmRemoveOpen(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!next && !busy) onClose();
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{person ? "Edit person" : "Add person"}</DialogTitle>
            <DialogDescription>
              Directory profile, reporting line, and annual leave entitlement.
            </DialogDescription>
          </DialogHeader>

          <form
            noValidate
            onSubmit={handleSubmit}
            className="flex flex-col gap-4"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <Label className="flex flex-col gap-1.5">
                <span>Name</span>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={120}
                  required
                />
              </Label>

              <Label className="flex flex-col gap-1.5">
                <span>Email</span>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  maxLength={254}
                />
              </Label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Label className="flex flex-col gap-1.5">
                <span>Job title</span>
                <Input
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  maxLength={120}
                />
              </Label>

              <Label className="flex flex-col gap-1.5">
                <span>Department</span>
                <Input
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  maxLength={120}
                />
              </Label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Label className="flex flex-col gap-1.5">
                <span>Location</span>
                <Input
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  maxLength={120}
                />
              </Label>

              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-medium text-ink">Status</span>
                <Select
                  aria-label="Status"
                  value={status}
                  onValueChange={(value) =>
                    setStatus(
                      value as "active" | "on_leave" | "leaving" | "former",
                    )
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUS_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-medium text-ink">Reports to</span>
                <Select
                  aria-label="Reports to"
                  value={managerId || NONE_VALUE}
                  onValueChange={(value) =>
                    setManagerId(value === NONE_VALUE ? "" : value)
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="No one" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE_VALUE}>No one</SelectItem>
                    {managerChoices.map((choice) => (
                      <SelectItem key={choice.id} value={choice.id}>
                        {choice.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-medium text-ink">
                  Sign-in account
                </span>
                <Select
                  aria-label="Sign-in account"
                  value={memberId || NONE_VALUE}
                  onValueChange={(value) =>
                    setMemberId(value === NONE_VALUE ? "" : value)
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Not linked" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE_VALUE}>Not linked</SelectItem>
                    {person?.memberId &&
                    !members.some((m) => m.id === person.memberId) ? (
                      <SelectItem value={person.memberId}>
                        Currently linked account
                      </SelectItem>
                    ) : null}
                    {members.map((member) => (
                      <SelectItem key={member.id} value={member.id}>
                        {member.name} ({member.email})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {membersError ? (
                  <p className="text-xs text-ink-muted">{membersError}</p>
                ) : null}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Label className="flex flex-col gap-1.5">
                <span>Start date</span>
                <Input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </Label>

              <Label className="flex flex-col gap-1.5">
                <span>End date</span>
                <Input
                  type="date"
                  value={endDate}
                  min={startDate || undefined}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </Label>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <Label className="flex flex-col gap-1.5">
                <span>Annual leave days</span>
                <Input
                  type="number"
                  min={0}
                  max={365}
                  step="0.5"
                  value={annualLeaveDays}
                  onChange={(e) => setAnnualLeaveDays(e.target.value)}
                />
              </Label>

              <Label className="flex flex-col gap-1.5">
                <span>Unused days that carry into next year (empty: none)</span>
                <Input
                  type="number"
                  min={0}
                  max={365}
                  step="0.5"
                  value={carryOverDays}
                  onChange={(e) => setCarryOverDays(e.target.value)}
                />
              </Label>

              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-medium text-ink">
                  Annual leave is earned
                </span>
                <Select
                  aria-label="Annual leave is earned"
                  value={accrual}
                  onValueChange={(value) =>
                    setAccrual(value as "upfront" | "monthly")
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ACCRUAL_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {error ? (
              <p role="alert" className="text-xs font-medium text-danger">
                {error}
              </p>
            ) : null}

            <DialogFooter className="flex flex-wrap items-center justify-between gap-2 pt-2">
              {person ? (
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  disabled={busy}
                  onClick={() => setConfirmRemoveOpen(true)}
                  className="mr-auto"
                >
                  Remove
                </Button>
              ) : null}
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={onClose}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={busy}>
                  {busy ? "Saving..." : "Save"}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmRemoveOpen} onOpenChange={setConfirmRemoveOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Remove {person?.name ?? "this person"}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This removes their directory record and unlinks any direct
              reports. Past leave history is preserved.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              onClick={() => void handleRemove()}
              className="bg-danger text-on-danger hover:bg-danger/90"
            >
              {busy ? "Removing..." : "Remove"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
