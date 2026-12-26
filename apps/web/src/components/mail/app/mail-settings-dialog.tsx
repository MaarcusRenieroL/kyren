"use client";

import { useEffect, useState } from "react";
import { CopyIcon, RefreshCwIcon } from "lucide-react";
import { useTrpcClient } from "@kyren/api/react";
import { Button } from "@kyren/ui/shadcn/button";
import { Checkbox } from "@kyren/ui/shadcn/checkbox";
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
import { NativeSelect } from "@kyren/ui/shadcn/native-select";
import { Textarea } from "@kyren/ui/shadcn/textarea";
import { toast, toastError, toastSuccess } from "@kyren/ui/index";
import { usePermission } from "~/src/components/permissions/permission-provider";
import type { Person } from "../compose-dialog";

export function MailSettingsDialog({
  open,
  onOpenChange,
  people,
  signature,
  onSaveSignature,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  people: Person[];
  signature: { content: string; enabled: boolean };
  onSaveSignature: (next: {
    content: string;
    enabled: boolean;
  }) => Promise<void>;
}) {
  const trpc = useTrpcClient();
  const canSend = usePermission("mail.send");
  const isAdmin = usePermission("org.settings.update");
  const [tab, setTab] = useState<"signature" | "vacation" | "external">(
    "signature",
  );
  const [sigContent, setSigContent] = useState(signature.content);
  const [sigEnabled, setSigEnabled] = useState(signature.enabled);
  const [savingSig, setSavingSig] = useState(false);

  const [vacLoading, setVacLoading] = useState(false);
  const [vacEnabled, setVacEnabled] = useState(false);
  const [vacSubject, setVacSubject] = useState("Out of office");
  const [vacBody, setVacBody] = useState("");
  const [vacStart, setVacStart] = useState("");
  const [vacEnd, setVacEnd] = useState("");
  const [savingVac, setSavingVac] = useState(false);

  const [inboxLoading, setInboxLoading] = useState(false);
  const [inboxToken, setInboxToken] = useState("");
  const [inboxEnabled, setInboxEnabled] = useState(false);
  const [defaultMemberId, setDefaultMemberId] = useState<string>("");
  const [replyToAddress, setReplyToAddress] = useState("");
  const [savingInbox, setSavingInbox] = useState(false);

  useEffect(() => {
    setSigContent(signature.content);
    setSigEnabled(signature.enabled);
  }, [signature.content, signature.enabled, open]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setVacLoading(true);
    trpc.mail.getAutoResponder
      .query()
      .then((res) => {
        if (cancelled) return;
        setVacEnabled(res.enabled);
        setVacSubject(res.subject);
        setVacBody(res.body);
        setVacStart(res.startsAt ? res.startsAt.slice(0, 10) : "");
        setVacEnd(res.endsAt ? res.endsAt.slice(0, 10) : "");
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setVacLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, trpc]);

  useEffect(() => {
    if (!open || !isAdmin) return;
    let cancelled = false;
    setInboxLoading(true);
    trpc.mail.getInboxSettings
      .query()
      .then((res) => {
        if (cancelled) return;
        setInboxToken(res.token);
        setInboxEnabled(res.enabled);
        setDefaultMemberId(res.defaultMemberId ?? "");
        setReplyToAddress(res.replyToAddress);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setInboxLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, isAdmin, trpc]);

  const webhookUrl =
    typeof window !== "undefined" && inboxToken
      ? `${window.location.origin}/api/inbound/mail/${inboxToken}`
      : "";

  async function saveSig() {
    setSavingSig(true);
    try {
      await onSaveSignature({ content: sigContent, enabled: sigEnabled });
      toastSuccess("Signature saved");
    } catch (error) {
      toastError(
        "Could not save signature",
        error instanceof Error ? error.message : undefined,
      );
    } finally {
      setSavingSig(false);
    }
  }

  async function saveVacation() {
    setSavingVac(true);
    try {
      await trpc.mail.saveAutoResponder.mutate({
        enabled: vacEnabled,
        subject: vacSubject.trim() || "Out of office",
        body: vacBody,
        startsAt: vacStart ? new Date(`${vacStart}T00:00:00`) : null,
        endsAt: vacEnd ? new Date(`${vacEnd}T23:59:59`) : null,
      });
      toastSuccess("Vacation responder saved");
    } catch (error) {
      toastError(
        "Could not save vacation responder",
        error instanceof Error ? error.message : undefined,
      );
    } finally {
      setSavingVac(false);
    }
  }

  async function saveInbox() {
    setSavingInbox(true);
    try {
      await trpc.mail.updateInboxSettings.mutate({
        enabled: inboxEnabled,
        defaultMemberId: defaultMemberId || null,
        replyToAddress: replyToAddress.trim(),
      });
      toastSuccess("External email settings saved");
    } catch (error) {
      toastError(
        "Could not save external email settings",
        error instanceof Error ? error.message : undefined,
      );
    } finally {
      setSavingInbox(false);
    }
  }

  async function rotateToken() {
    setSavingInbox(true);
    try {
      const res = await trpc.mail.rotateInboxToken.mutate();
      setInboxToken(res.token);
      toastSuccess("Webhook URL rotated");
    } catch (error) {
      toastError(
        "Could not rotate webhook URL",
        error instanceof Error ? error.message : undefined,
      );
    } finally {
      setSavingInbox(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Mail settings</DialogTitle>
          <DialogDescription>
            Configure your email signature and external inbound email.
          </DialogDescription>
        </DialogHeader>

        <div
          className="flex gap-2 border-b border-hairline pb-2"
          role="tablist"
        >
          <Button
            type="button"
            size="sm"
            variant={tab === "signature" ? "secondary" : "ghost"}
            role="tab"
            aria-selected={tab === "signature"}
            onClick={() => setTab("signature")}
          >
            Signature
          </Button>
          <Button
            type="button"
            size="sm"
            variant={tab === "vacation" ? "secondary" : "ghost"}
            role="tab"
            aria-selected={tab === "vacation"}
            onClick={() => setTab("vacation")}
          >
            Vacation responder
          </Button>
          {isAdmin ? (
            <Button
              type="button"
              size="sm"
              variant={tab === "external" ? "secondary" : "ghost"}
              role="tab"
              aria-selected={tab === "external"}
              onClick={() => setTab("external")}
            >
              External email
            </Button>
          ) : null}
        </div>

        {tab === "signature" ? (
          <div className="flex flex-col gap-3">
            <Label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={sigEnabled}
                disabled={!canSend || savingSig}
                onCheckedChange={(checked) => setSigEnabled(checked === true)}
              />
              Append signature to new messages and replies
            </Label>
            <Textarea
              aria-label="Email signature"
              rows={5}
              maxLength={2000}
              disabled={!canSend || savingSig}
              placeholder="Best regards,&#10;Your Name"
              value={sigContent}
              onChange={(event) => setSigContent(event.target.value)}
            />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Close
              </Button>
              {canSend ? (
                <Button
                  type="button"
                  loading={savingSig}
                  onClick={() => void saveSig()}
                >
                  Save signature
                </Button>
              ) : null}
            </DialogFooter>
          </div>
        ) : tab === "vacation" ? (
          <div className="flex flex-col gap-3">
            {vacLoading ? (
              <p className="text-sm text-ink-2">Loading settings…</p>
            ) : (
              <>
                <Label className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={vacEnabled}
                    disabled={!canSend || savingVac}
                    onCheckedChange={(checked) =>
                      setVacEnabled(checked === true)
                    }
                  />
                  Send automatic replies while away
                </Label>
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex flex-col gap-1">
                    <Label htmlFor="mail-vac-start">First day (optional)</Label>
                    <Input
                      id="mail-vac-start"
                      type="date"
                      disabled={!canSend || savingVac}
                      value={vacStart}
                      onChange={(e) => setVacStart(e.target.value)}
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <Label htmlFor="mail-vac-end">Last day (optional)</Label>
                    <Input
                      id="mail-vac-end"
                      type="date"
                      disabled={!canSend || savingVac}
                      value={vacEnd}
                      onChange={(e) => setVacEnd(e.target.value)}
                    />
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <Label htmlFor="mail-vac-subject">Subject prefix</Label>
                  <Input
                    id="mail-vac-subject"
                    maxLength={120}
                    disabled={!canSend || savingVac}
                    value={vacSubject}
                    onChange={(e) => setVacSubject(e.target.value)}
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <Label htmlFor="mail-vac-body">Message</Label>
                  <Textarea
                    id="mail-vac-body"
                    rows={4}
                    maxLength={10000}
                    disabled={!canSend || savingVac}
                    placeholder="I'm currently out of the office and will reply when I return."
                    value={vacBody}
                    onChange={(e) => setVacBody(e.target.value)}
                  />
                </div>
                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => onOpenChange(false)}
                  >
                    Close
                  </Button>
                  {canSend ? (
                    <Button
                      type="button"
                      loading={savingVac}
                      onClick={() => void saveVacation()}
                    >
                      Save responder
                    </Button>
                  ) : null}
                </DialogFooter>
              </>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {inboxLoading ? (
              <p className="text-sm text-ink-2">Loading settings…</p>
            ) : (
              <>
                <Label className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={inboxEnabled}
                    disabled={savingInbox}
                    onCheckedChange={(checked) =>
                      setInboxEnabled(checked === true)
                    }
                  />
                  Accept inbound external emails via webhook
                </Label>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="mail-webhook-url">Inbound webhook URL</Label>
                  <div className="flex gap-2">
                    <Input
                      id="mail-webhook-url"
                      readOnly
                      value={webhookUrl}
                      className="font-mono text-xs"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      aria-label="Copy webhook URL"
                      onClick={() => {
                        if (!webhookUrl) return;
                        void navigator.clipboard.writeText(webhookUrl);
                        toast("Copied webhook URL");
                      }}
                    >
                      <CopyIcon className="size-4" aria-hidden />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      aria-label="Rotate webhook URL"
                      disabled={savingInbox}
                      onClick={() => void rotateToken()}
                    >
                      <RefreshCwIcon className="size-4" aria-hidden />
                    </Button>
                  </div>
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="mail-reply-to">Reply-To email address</Label>
                  <Input
                    id="mail-reply-to"
                    type="email"
                    placeholder="inbox@yourdomain.com"
                    value={replyToAddress}
                    onChange={(event) => setReplyToAddress(event.target.value)}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="mail-default-recipient">
                    Default recipient (fallback)
                  </Label>
                  <NativeSelect
                    id="mail-default-recipient"
                    value={defaultMemberId}
                    onChange={(event) => setDefaultMemberId(event.target.value)}
                  >
                    <option value="">Organization owner</option>
                    {people.map((person) => (
                      <option key={person.id} value={person.id}>
                        {person.name} ({person.email})
                      </option>
                    ))}
                  </NativeSelect>
                </div>
                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => onOpenChange(false)}
                  >
                    Close
                  </Button>
                  <Button
                    type="button"
                    loading={savingInbox}
                    onClick={() => void saveInbox()}
                  >
                    Save settings
                  </Button>
                </DialogFooter>
              </>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
