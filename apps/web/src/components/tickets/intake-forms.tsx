"use client";

import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from "@kyren/ui/shadcn/collapsible";
import { Label } from "@kyren/ui/shadcn/label";
import { Checkbox } from "@kyren/ui/shadcn/checkbox";
import { useCallback, useEffect, useState } from "react";
import { ClipboardListIcon, ExternalLinkIcon } from "lucide-react";

import { useTrpcClient } from "@kyren/api/react";
import { toastError, toastSuccess } from "@kyren/ui/index";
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
import { Input } from "@kyren/ui/shadcn/input";
import { Textarea } from "@kyren/ui/shadcn/textarea";
import { copyText } from "~/src/lib/clipboard";
import { apiPath } from "~/src/lib/paths";

import { IntakeFieldRow } from "./intake-field-row";
import { blank, type Draft, type Form } from "./intake-types";
import { EmbeddedCardHeader, SetupCardTrigger } from "./ticket-visuals";

/** For people who manage intake forms: public forms whose answers open tickets. */
export function IntakeForms({ embedded = false }: { embedded?: boolean } = {}) {
  const trpc = useTrpcClient();
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [forms, setForms] = useState<Form[]>([]);
  const [draft, setDraft] = useState<Draft>(blank());
  const [busy, setBusy] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Form | null>(null);

  const load = useCallback(async () => {
    setLoadFailed(false);
    try {
      setForms((await trpc.intake.list.query()) as Form[]);
      setLoaded(true);
    } catch {
      setLoadFailed(true);
    }
  }, [trpc]);

  useEffect(() => {
    if (embedded && !loaded) void load();
  }, [embedded, loaded, load]);

  async function run(work: () => Promise<unknown>, done: string) {
    if (busy) return;
    setBusy(true);

    try {
      await work();
      toastSuccess(done);
      await load();
    } catch (error) {
      toastError(error, "Could not save the form.");
    } finally {
      setBusy(false);
    }
  }

  function setField(index: number, patch: Partial<Draft["fields"][number]>) {
    setDraft({
      ...draft,
      fields: draft.fields.map((field, i) =>
        i === index ? { ...field, ...patch } : field,
      ),
    });
  }

  const link = (token: string) =>
    typeof window === "undefined"
      ? ""
      : `${window.location.origin}${apiPath(`/forms/${token}`)}`;

  const body = (
    <div
      className={
        embedded
          ? "grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]"
          : "flex flex-col gap-3"
      }
    >
      <div>
        <p className="text-sm text-ink-2">
          Share a form&apos;s link with customers. Each answer opens a ticket.
        </p>

        {loadFailed ? (
          <div
            role="alert"
            className="mt-3 flex items-center gap-2 text-sm text-danger-text"
          >
            <span>Could not load intake forms.</span>
            <Button size="sm" variant="outline" onClick={() => void load()}>
              Retry
            </Button>
          </div>
        ) : (
          <ul className="mt-3 flex flex-col gap-2 text-sm">
            {forms.length === 0 ? (
              <li className="rounded-xl border border-dashed border-hairline px-3 py-4 text-center text-xs text-ink-3">
                No intake forms yet.
              </li>
            ) : (
              forms.map((form) => {
                const formUrl = link(form.token);
                return (
                  <li
                    key={form.id}
                    className={`rounded-xl border p-3 transition-colors ${
                      draft.id === form.id
                        ? "border-hairline-strong bg-sunken/70"
                        : "border-hairline hover:bg-sunken/40"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Button
                        variant="custom"
                        type="button"
                        disabled={busy}
                        className="flex-1 truncate text-left font-medium text-ink hover:underline disabled:opacity-60"
                        onClick={() =>
                          setDraft({
                            id: form.id,
                            name: form.name,
                            description: form.description,
                            enabled: form.enabled,
                            fields: form.fields.map((f, i) => ({
                              id: f.id ?? `f${i + 1}`,
                              label: f.label,
                              type: f.type,
                              required: f.required,
                              options: (f.options ?? []).join(", "),
                            })),
                          })
                        }
                      >
                        {form.name}
                      </Button>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          form.enabled
                            ? "bg-tint-teams text-ink"
                            : "bg-sunken text-ink-3"
                        }`}
                      >
                        {form.enabled ? "On" : "Off"}
                      </span>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => setPendingDelete(form)}
                      >
                        Delete
                      </Button>
                    </div>
                    <div className="mt-2 flex items-center gap-1.5 rounded-lg bg-sunken/60 px-2.5 py-1.5">
                      <p className="min-w-0 flex-1 break-all font-mono text-xs text-ink-2">
                        {formUrl}
                      </p>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          void copyText(formUrl).then((done) => {
                            if (done) toastSuccess("Form link copied");
                          })
                        }
                      >
                        Copy
                      </Button>
                      {formUrl ? (
                        <Button
                          asChild
                          size="sm"
                          variant="ghost"
                          aria-label={`Open ${form.name}`}
                        >
                          <a href={formUrl} target="_blank" rel="noreferrer">
                            <ExternalLinkIcon
                              className="size-3.5"
                              aria-hidden
                            />
                          </a>
                        </Button>
                      ) : null}
                    </div>
                  </li>
                );
              })
            )}
          </ul>
        )}
      </div>

      <form
        className="flex flex-col gap-3 rounded-xl border border-hairline bg-sunken/30 p-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (busy || !draft.name.trim()) return;
          void run(async () => {
            await trpc.intake.save.mutate({
              ...draft,
              fields: draft.fields.map((field) => ({
                id: field.id,
                label: field.label,
                type: field.type,
                required: field.required,
                ...(field.type === "choice"
                  ? {
                      options: field.options
                        .split(",")
                        .map((option) => option.trim())
                        .filter(Boolean),
                    }
                  : {}),
              })),
            });
            setDraft(blank());
          }, "Form saved");
        }}
      >
        <Input
          aria-label="Form name"
          placeholder="Form name"
          maxLength={120}
          value={draft.name}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
        />
        <Textarea
          aria-label="Form introduction"
          placeholder="Introduction shown above the questions"
          rows={2}
          maxLength={1000}
          value={draft.description}
          onChange={(e) => setDraft({ ...draft, description: e.target.value })}
        />
        {draft.fields.map((field, index) => (
          <IntakeFieldRow
            key={field.id}
            index={index}
            field={field}
            canRemove={draft.fields.length > 1}
            onUpdate={setField}
            onRemove={(i) =>
              setDraft({
                ...draft,
                fields: draft.fields.filter((_, idx) => idx !== i),
              })
            }
          />
        ))}
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={busy || draft.fields.length >= 20}
            onClick={() =>
              setDraft({
                ...draft,
                fields: [
                  ...draft.fields,
                  {
                    id: crypto.randomUUID(),
                    label: "",
                    type: "text",
                    required: false,
                    options: "",
                  },
                ],
              })
            }
          >
            Add question
          </Button>
          <Label className="flex items-center gap-1 text-ink-2">
            <Checkbox
              checked={draft.enabled}
              onCheckedChange={(checked) =>
                setDraft({ ...draft, enabled: checked === true })
              }
            />
            Accepting answers
          </Label>
          <Button
            type="submit"
            size="sm"
            variant="outline"
            disabled={busy || !draft.name.trim()}
          >
            {draft.id ? "Save form" : "Create form"}
          </Button>
          {draft.id ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => setDraft(blank())}
            >
              New form
            </Button>
          ) : null}
        </div>
      </form>
    </div>
  );

  const confirmDialog = (
    <AlertDialog
      open={Boolean(pendingDelete)}
      onOpenChange={(next) => {
        if (!next) setPendingDelete(null);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete intake form?</AlertDialogTitle>
          <AlertDialogDescription>
            {pendingDelete
              ? `Delete "${pendingDelete.name}"? Its public link will stop working.`
              : "Its public link will stop working."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            className="bg-danger text-ink-inverse hover:bg-danger/90"
            disabled={busy}
            onClick={() => {
              const target = pendingDelete;
              if (!target) return;
              setPendingDelete(null);
              void run(async () => {
                await trpc.intake.remove.mutate({ id: target.id });
                if (draft.id === target.id) setDraft(blank());
              }, "Form deleted");
            }}
          >
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );

  if (embedded) {
    return (
      <section className="rounded-xl border border-hairline bg-surface p-6">
        <EmbeddedCardHeader
          icon={ClipboardListIcon}
          title="Intake forms"
          description="Collect structured customer requests via shareable links"
        />
        <div className="mt-4">{body}</div>
        {confirmDialog}
      </section>
    );
  }

  return (
    <Collapsible
      role="group"
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next && !loaded) void load();
      }}
      className="rounded-xl border border-hairline bg-surface p-4"
    >
      <CollapsibleTrigger className="group flex w-full cursor-pointer items-center gap-3 rounded-xl text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <SetupCardTrigger
          icon={ClipboardListIcon}
          title="Intake forms"
          description="Collect structured customer requests via shareable links"
        />
      </CollapsibleTrigger>
      <CollapsibleContent
        forceMount
        className="mt-4 border-t border-hairline pt-4 data-[state=closed]:hidden"
      >
        {body}
      </CollapsibleContent>
      {confirmDialog}
    </Collapsible>
  );
}
