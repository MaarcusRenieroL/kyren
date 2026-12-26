"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { EyeIcon, EyeOffIcon, LandmarkIcon, Trash2Icon } from "lucide-react";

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
import { Skeleton } from "@kyren/ui/shadcn/skeleton";
import { toastError, toastSuccess } from "@kyren/ui/index";

import { messageOf } from "../../tickets/labels";

type MaskedBankDetails =
  inferRouterOutputs<AppRouter>["payroll"]["bankDetailsGet"];
type RevealedBankDetails =
  inferRouterOutputs<AppRouter>["payroll"]["bankDetailsReveal"];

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

export function BankDetailsDialog({
  employee,
  canManage,
  canApprove,
  onClose,
}: {
  employee: { id: string; name: string } | null;
  canManage: boolean;
  canApprove: boolean;
  onClose: () => void;
}) {
  const trpc = useTrpcClient();
  const [details, setDetails] = useState<MaskedBankDetails | undefined>(
    undefined,
  );
  const [failed, setFailed] = useState(false);
  const [revealed, setRevealed] = useState<RevealedBankDetails | null>(null);
  const [editing, setEditing] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const [accountHolder, setAccountHolder] = useState("");
  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [routingCode, setRoutingCode] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const requestIdRef = useRef(0);
  const employeeId = employee?.id ?? null;

  const load = useCallback(async () => {
    if (!employeeId) return;
    const reqId = ++requestIdRef.current;
    setFailed(false);
    setDetails(undefined);
    try {
      const result = await trpc.payroll.bankDetailsGet.query({ employeeId });
      if (requestIdRef.current !== reqId) return;
      setDetails(result);
      setAccountHolder(result?.accountHolder ?? employee?.name ?? "");
      setBankName(result?.bankName ?? "");
      setCurrency(result?.currency ?? "USD");
      setAccountNumber("");
      setRoutingCode("");
      setEditing(!result && canManage);
    } catch {
      if (requestIdRef.current !== reqId) return;
      setFailed(true);
    }
  }, [trpc, employeeId, employee?.name, canManage]);

  useEffect(() => {
    setRevealed(null);
    setFormError(null);
    setConfirmDeleteOpen(false);
    if (!employeeId) {
      setDetails(undefined);
      setEditing(false);
      return;
    }
    void load();
  }, [employeeId, load]);

  async function handleReveal() {
    if (!employeeId || busy) return;
    if (revealed) {
      setRevealed(null);
      return;
    }
    setBusy(true);
    try {
      const full = await trpc.payroll.bankDetailsReveal.mutate({ employeeId });
      setRevealed(full);
    } catch (err) {
      toastError(messageOf(err) ?? "Couldn't reveal bank details.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    if (!employeeId || busy) return;

    const holder = accountHolder.trim();
    const bank = bankName.trim();
    const acct = accountNumber.trim();
    const routing = routingCode.trim();

    if (!holder) return setFormError("Enter the account holder name.");
    if (!bank) return setFormError("Enter the bank name.");
    if (acct.length < 4 || acct.length > 34) {
      return setFormError(
        "Enter an account number between 4 and 34 characters.",
      );
    }
    if (routing.length < 2 || routing.length > 24) {
      return setFormError(
        "Enter a routing or sort code between 2 and 24 characters.",
      );
    }

    setBusy(true);
    setFormError(null);
    try {
      const saved = await trpc.payroll.bankDetailsUpsert.mutate({
        employeeId,
        accountHolder: holder,
        bankName: bank,
        accountNumber: acct,
        routingCode: routing,
        currency,
      });
      setDetails(saved);
      setRevealed(null);
      setAccountNumber("");
      setRoutingCode("");
      setEditing(false);
      toastSuccess("Bank details saved.");
    } catch (err) {
      setFormError(messageOf(err) ?? "Couldn't save bank details.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!employeeId || busy) return;
    setBusy(true);
    try {
      await trpc.payroll.bankDetailsDelete.mutate({ employeeId });
      setDetails(null);
      setRevealed(null);
      setConfirmDeleteOpen(false);
      setEditing(canManage);
      toastSuccess("Bank details removed.");
    } catch (err) {
      toastError(messageOf(err) ?? "Couldn't remove bank details.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Dialog
        open={employee !== null}
        onOpenChange={(next) => {
          if (!next && !busy) onClose();
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <LandmarkIcon className="h-4 w-4 text-ink-2" aria-hidden />
              <span>Bank details — {employee?.name ?? ""}</span>
            </DialogTitle>
            <DialogDescription>
              Encrypted at rest. Full account numbers are only revealed to
              approvers and logged to the audit trail.
            </DialogDescription>
          </DialogHeader>

          {failed ? (
            <div className="flex flex-col items-start gap-3 py-2">
              <p className="text-sm text-ink-2">
                Couldn&apos;t load bank details.
              </p>
              <Button size="sm" variant="outline" onClick={() => void load()}>
                Retry
              </Button>
            </div>
          ) : details === undefined ? (
            <div className="flex flex-col gap-2 py-2">
              <Skeleton className="h-14 w-full rounded-lg" />
              <Skeleton className="h-10 w-full rounded-lg" />
            </div>
          ) : editing ? (
            <form
              noValidate
              onSubmit={handleSave}
              className="flex flex-col gap-3"
            >
              <Label className="flex flex-col gap-1.5">
                <span>Account holder</span>
                <Input
                  value={accountHolder}
                  onChange={(e) => setAccountHolder(e.target.value)}
                  maxLength={120}
                />
              </Label>

              <div className="grid gap-3 sm:grid-cols-2">
                <Label className="flex flex-col gap-1.5">
                  <span>Bank name</span>
                  <Input
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    maxLength={120}
                  />
                </Label>

                <div className="flex flex-col gap-1.5">
                  <span className="text-sm font-medium text-ink">Currency</span>
                  <Select
                    aria-label="Bank currency"
                    value={currency}
                    onValueChange={setCurrency}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CURRENCIES.map((code) => (
                        <SelectItem key={code} value={code}>
                          {code}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <Label className="flex flex-col gap-1.5">
                  <span>Account number / IBAN</span>
                  <Input
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value)}
                    maxLength={34}
                    autoComplete="off"
                  />
                </Label>

                <Label className="flex flex-col gap-1.5">
                  <span>Routing / sort code</span>
                  <Input
                    value={routingCode}
                    onChange={(e) => setRoutingCode(e.target.value)}
                    maxLength={24}
                    autoComplete="off"
                  />
                </Label>
              </div>

              {formError ? (
                <p
                  role="alert"
                  className="text-xs font-medium text-danger-text"
                >
                  {formError}
                </p>
              ) : null}

              <DialogFooter className="pt-2">
                {details ? (
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => {
                      setEditing(false);
                      setFormError(null);
                    }}
                  >
                    Cancel
                  </Button>
                ) : null}
                <Button type="submit" disabled={busy}>
                  {busy ? "Saving..." : "Save bank details"}
                </Button>
              </DialogFooter>
            </form>
          ) : details ? (
            <div className="flex flex-col gap-4">
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-xl border border-hairline bg-sunken/40 p-3 text-sm">
                <dt className="text-ink-2">Account holder</dt>
                <dd className="font-medium text-ink">
                  {details.accountHolder}
                </dd>
                <dt className="text-ink-2">Bank</dt>
                <dd className="text-ink">{details.bankName}</dd>
                <dt className="text-ink-2">Currency</dt>
                <dd className="font-mono text-ink">{details.currency}</dd>
                <dt className="text-ink-2">Account</dt>
                <dd className="font-mono text-ink">
                  {revealed ? revealed.accountNumber : `•••• ${details.last4}`}
                </dd>
                {revealed ? (
                  <>
                    <dt className="text-ink-2">Routing code</dt>
                    <dd className="font-mono text-ink">
                      {revealed.routingCode}
                    </dd>
                  </>
                ) : null}
              </dl>

              <DialogFooter className="flex flex-wrap items-center justify-between gap-2">
                {canManage ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={busy}
                    onClick={() => setConfirmDeleteOpen(true)}
                    className="mr-auto text-danger-text hover:text-danger-text"
                  >
                    <Trash2Icon className="h-3.5 w-3.5" aria-hidden />
                    Remove
                  </Button>
                ) : null}
                <div className="flex flex-wrap items-center gap-2">
                  {canApprove ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      onClick={() => void handleReveal()}
                    >
                      {revealed ? (
                        <>
                          <EyeOffIcon className="h-3.5 w-3.5" aria-hidden />
                          Hide
                        </>
                      ) : (
                        <>
                          <EyeIcon className="h-3.5 w-3.5" aria-hidden />
                          Reveal full details
                        </>
                      )}
                    </Button>
                  ) : null}
                  {canManage ? (
                    <Button
                      type="button"
                      size="sm"
                      disabled={busy}
                      onClick={() => setEditing(true)}
                    >
                      Update
                    </Button>
                  ) : null}
                </div>
              </DialogFooter>
            </div>
          ) : (
            <p className="py-2 text-sm text-ink-2">
              No bank details on file for this employee.
            </p>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmDeleteOpen} onOpenChange={setConfirmDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove bank details?</AlertDialogTitle>
            <AlertDialogDescription>
              This deletes stored payout account details for {employee?.name}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              onClick={() => void handleDelete()}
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
