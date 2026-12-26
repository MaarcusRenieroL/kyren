"use client";

import { type FormEvent, useEffect, useState } from "react";

import { useTrpcClient } from "@kyren/api/react";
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
import { Textarea } from "@kyren/ui/shadcn/textarea";
import { toastSuccess } from "@kyren/ui/index";

import { messageOf } from "../tickets/labels";
import { countWorkingDays, LEAVE_TYPES } from "./leave-helpers";

export function LeaveRequestDialog({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}) {
  const trpc = useTrpcClient();
  const [type, setType] = useState<
    "annual" | "sick" | "parental" | "unpaid" | "other"
  >("annual");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setType("annual");
    setStartDate("");
    setEndDate("");
    setNote("");
    setError(null);
  }, [open]);

  const workingDays = countWorkingDays(startDate, endDate);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;

    if (!startDate || !endDate) {
      setError("Pick a first and last day.");
      return;
    }
    if (endDate < startDate) {
      setError("The last day can't be before the first day.");
      return;
    }
    if (workingDays === 0) {
      setError("That range is only weekend days.");
      return;
    }

    setBusy(true);
    setError(null);
    try {
      await trpc.hr.leaveRequest.mutate({
        type,
        startDate,
        endDate,
        note: note.trim() || null,
      });
      toastSuccess("Time off request sent.");
      onCreated();
    } catch (caught) {
      setError(messageOf(caught) ?? "Couldn't send request.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !busy) onClose();
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Request time off</DialogTitle>
          <DialogDescription>
            Weekends are excluded automatically from your working-day total.
          </DialogDescription>
        </DialogHeader>

        <form
          noValidate
          onSubmit={handleSubmit}
          className="flex flex-col gap-4"
        >
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-ink">Type</span>
            <Select
              aria-label="Type"
              value={type}
              onValueChange={(value) =>
                setType(
                  value as "annual" | "sick" | "parental" | "unpaid" | "other",
                )
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LEAVE_TYPES.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Label className="flex flex-col gap-1.5">
              <span>First day</span>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </Label>

            <Label className="flex flex-col gap-1.5">
              <span>Last day</span>
              <Input
                type="date"
                value={endDate}
                min={startDate || undefined}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </Label>
          </div>

          {startDate && endDate && endDate >= startDate ? (
            <div className="rounded-lg bg-sunken px-3 py-2 text-xs text-ink-muted">
              {workingDays} working {workingDays === 1 ? "day" : "days"}
            </div>
          ) : null}

          <Label className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span>Note (optional)</span>
              <span className="text-xs font-normal text-ink-muted">
                {note.length}/500
              </span>
            </div>
            <Textarea
              rows={3}
              maxLength={500}
              placeholder="Optional handover or context..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </Label>

          {error ? (
            <p role="alert" className="text-xs font-medium text-danger">
              {error}
            </p>
          ) : null}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Sending..." : "Send request"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
