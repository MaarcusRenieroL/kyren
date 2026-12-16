"use client";

import { useState } from "react";
import { LifeBuoyIcon } from "lucide-react";

import { useTrpcClient } from "@kyren/api/react";
import { toastError, toastSuccess } from "@kyren/ui/lib/toast";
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
import { NativeSelect } from "@kyren/ui/shadcn/native-select";
import { Textarea } from "@kyren/ui/shadcn/textarea";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function ReportKyrenIssueDialog({ open, onOpenChange }: Props) {
  const trpc = useTrpcClient();
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [priority, setPriority] = useState<
    "low" | "normal" | "high" | "urgent"
  >("normal");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (subject.trim().length < 3 || body.trim().length < 10) return;

    setSubmitting(true);
    try {
      await trpc.user.reportPlatformIssue.mutate({
        subject: subject.trim(),
        body: body.trim(),
        priority,
      });
      toastSuccess("Submitted to Kyren support");
      setSubject("");
      setBody("");
      setPriority("normal");
      onOpenChange(false);
    } catch (error) {
      toastError(error, "Could not submit issue");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <LifeBuoyIcon className="size-4 text-signal" />
            Report Kyren Issue
          </DialogTitle>
          <DialogDescription>
            Send a bug report or feature request straight to the Kyren platform
            team.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5">
            <label
              htmlFor="kyren-issue-subject"
              className="text-xs font-medium"
            >
              Subject
            </label>
            <Input
              id="kyren-issue-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Short summary of the issue"
              minLength={3}
              maxLength={200}
              required
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="kyren-issue-priority"
              className="text-xs font-medium"
            >
              Priority
            </label>
            <NativeSelect
              id="kyren-issue-priority"
              value={priority}
              onChange={(e) =>
                setPriority(
                  e.target.value as "low" | "normal" | "high" | "urgent",
                )
              }
            >
              <option value="low">Low</option>
              <option value="normal">Normal</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </NativeSelect>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="kyren-issue-body" className="text-xs font-medium">
              Details
            </label>
            <Textarea
              id="kyren-issue-body"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="What happened and how to reproduce it..."
              rows={4}
              minLength={10}
              maxLength={5000}
              required
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Sending..." : "Submit"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
