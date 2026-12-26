"use client";

import { useEffect, useState } from "react";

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
import { Textarea } from "@kyren/ui/shadcn/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@kyren/ui/shadcn/select";

import { messageOf, priorityLabels } from "./labels";

type Props = {
  open: boolean;
  onClose: () => void;
  onCreated: (id: string) => void;
};

export function NewTicketDialog({ open, onClose, onCreated }: Props) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <Form open={open} onCreated={onCreated} onClose={onClose} />
      </DialogContent>
    </Dialog>
  );
}

function Form({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const trpc = useTrpcClient();
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [requesterName, setRequesterName] = useState("");
  const [requesterEmail, setRequesterEmail] = useState("");
  const [priority, setPriority] =
    useState<keyof typeof priorityLabels>("normal");
  const [category, setCategory] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setSubject("");
      setDescription("");
      setRequesterName("");
      setRequesterEmail("");
      setPriority("normal");
      setCategory("");
      setError(null);
      setBusy(false);
    }
  }, [open]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);

    try {
      const { id } = await trpc.tickets.create.mutate({
        subject,
        description,
        requesterName,
        requesterEmail: requesterEmail.trim() || null,
        priority: priority as "low" | "normal" | "high" | "urgent",
        category: category.trim() || null,
        assigneeMemberId: null,
      });
      onCreated(id);
    } catch (err) {
      setError(messageOf(err) ?? "Could not create the ticket.");
      setBusy(false);
    }
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>New ticket</DialogTitle>
        <DialogDescription>
          Log a request from a customer or a teammate.
        </DialogDescription>
      </DialogHeader>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="tk-subject">Subject</Label>
        <Input
          id="tk-subject"
          maxLength={200}
          autoFocus
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="tk-name">Requester</Label>
          <Input
            id="tk-name"
            maxLength={120}
            value={requesterName}
            onChange={(e) => setRequesterName(e.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="tk-email">Email (optional)</Label>
          <Input
            id="tk-email"
            type="email"
            maxLength={200}
            value={requesterEmail}
            onChange={(e) => setRequesterEmail(e.target.value)}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="tk-priority">Priority</Label>
          <Select
            aria-label="Priority"
            value={priority}
            onValueChange={(value) => setPriority(value)}
          >
            <SelectTrigger
              id="tk-priority"
              aria-label="Priority"
              className="w-full"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(priorityLabels).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="tk-category">Category (optional)</Label>
          <Input
            id="tk-category"
            maxLength={80}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          />
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="tk-desc">What happened</Label>
        <Textarea
          id="tk-desc"
          rows={4}
          maxLength={10000}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>

      {error ? (
        <p role="alert" className="text-sm text-danger-text">
          {error}
        </p>
      ) : null}

      <DialogFooter>
        <Button type="button" variant="ghost" disabled={busy} onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={busy}>
          Create ticket
        </Button>
      </DialogFooter>
    </form>
  );
}
