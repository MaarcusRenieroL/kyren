"use client";

import { Label } from "@kyren/ui/shadcn/label";
import { Textarea } from "@kyren/ui/shadcn/textarea";
import { Input } from "@kyren/ui/shadcn/input";
import { Button } from "@kyren/ui/shadcn/button";
import { useEffect, useState, type FormEvent } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@kyren/ui/shadcn/select";
import { apiPath } from "~/src/lib/paths";

type Field = {
  id: string;
  label: string;
  type: "name" | "email" | "text" | "longtext" | "choice";
  required: boolean;
  options?: string[];
};

type Form = { name: string; description: string; fields: Field[] };

/** What a visitor sees at a form's public link: the questions and a send button. */
export function PublicIntakeForm({ token }: { token: string }) {
  const [form, setForm] = useState<Form | null>(null);
  const [missing, setMissing] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [trap, setTrap] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setForm(null);
    setMissing(false);
    setLoadError(false);
    setAnswers({});
    setErrors({});
    setDone(null);

    void fetch(apiPath(`/api/forms/${token}`), { cache: "no-store" })
      .then(async (response) => {
        if (cancelled) return;
        if (response.ok) setForm((await response.json()) as Form);
        else setMissing(true);
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  async function send(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setErrors({});

    try {
      const response = await fetch(apiPath(`/api/forms/${token}`), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ answers, website: trap }),
      });
      const result = (await response.json()) as {
        ok?: boolean;
        ref?: string;
        errors?: Record<string, string>;
      };

      if (result.ok) setDone(result.ref ?? "");
      else setErrors(result.errors ?? { form: "Could not send. Try again." });
    } catch {
      setErrors({ form: "Could not send. Try again." });
    } finally {
      setBusy(false);
    }
  }

  if (missing) {
    return (
      <main className="mx-auto max-w-xl px-4 py-12">
        <div className="rounded-xl border border-hairline bg-surface p-6">
          <p className="text-sm text-ink-2">We can&apos;t find that form.</p>
        </div>
      </main>
    );
  }

  if (loadError) {
    return (
      <main className="mx-auto max-w-xl px-4 py-12">
        <div className="rounded-xl border border-hairline bg-surface p-6">
          <p role="alert" className="text-sm text-danger-text">
            Could not load this form. Please refresh and try again.
          </p>
        </div>
      </main>
    );
  }

  if (!form) {
    return (
      <main
        role="status"
        className="mx-auto max-w-xl px-4 py-12 text-sm text-ink-2"
      >
        <div className="space-y-3 rounded-xl border border-hairline bg-surface p-6">
          <span>Loading form…</span>
          <div className="h-6 w-48 animate-pulse rounded bg-sunken" />
          <div className="h-24 animate-pulse rounded-xl bg-sunken" />
        </div>
      </main>
    );
  }

  if (done !== null) {
    return (
      <main className="mx-auto max-w-xl px-4 py-12">
        <div className="rounded-xl border border-hairline bg-surface p-6">
          <span className="inline-block rounded-full bg-tint-teams px-2.5 py-0.5 text-xs font-medium text-ink">
            Submitted
          </span>
          <h1 className="mt-3 text-xl font-semibold text-ink">Thank you</h1>
          <p className="mt-2 text-sm text-ink-2">
            We received your request
            {done && done !== "SUP-0" ? ` (${done})` : ""} and will be in touch.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-xl px-4 py-12">
      <div className="rounded-xl border border-hairline bg-surface p-6">
        <p className="text-[11px] font-medium uppercase tracking-wider text-ink-3">
          Support request
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">
          {form.name}
        </h1>
        {form.description ? (
          <p className="mt-2 whitespace-pre-wrap text-sm text-ink-2">
            {form.description}
          </p>
        ) : null}
        <form className="mt-6 flex flex-col gap-4" onSubmit={send} noValidate>
          {form.fields.map((field) => {
            const errorId = errors[field.id] ? `${field.id}-error` : undefined;
            const invalid = Boolean(errors[field.id]) || undefined;
            const required = field.required || undefined;

            return (
              <div
                key={field.id}
                className="flex flex-col items-stretch gap-1.5 text-sm"
              >
                <Label className="text-ink">
                  {field.label}
                  {field.required ? " *" : ""}
                </Label>
                {field.type === "longtext" ? (
                  <Textarea
                    aria-label={field.label}
                    rows={5}
                    maxLength={5000}
                    aria-required={required}
                    aria-invalid={invalid}
                    aria-describedby={errorId}
                    value={answers[field.id] ?? ""}
                    onChange={(e) =>
                      setAnswers({ ...answers, [field.id]: e.target.value })
                    }
                  />
                ) : field.type === "choice" ? (
                  <Select
                    aria-label={field.label}
                    value={answers[field.id] ?? ""}
                    onValueChange={(value) =>
                      setAnswers({ ...answers, [field.id]: value })
                    }
                  >
                    <SelectTrigger
                      aria-label={field.label}
                      aria-required={required}
                      aria-invalid={invalid}
                      aria-describedby={errorId}
                      className="w-full"
                    >
                      <SelectValue placeholder="Choose…" />
                    </SelectTrigger>
                    <SelectContent>
                      {(field.options ?? []).map((option) => (
                        <SelectItem key={option} value={option}>
                          {option}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    aria-label={field.label}
                    type={field.type === "email" ? "email" : "text"}
                    maxLength={300}
                    aria-required={required}
                    aria-invalid={invalid}
                    aria-describedby={errorId}
                    value={answers[field.id] ?? ""}
                    onChange={(e) =>
                      setAnswers({ ...answers, [field.id]: e.target.value })
                    }
                  />
                )}
                {errors[field.id] ? (
                  <span
                    id={errorId}
                    role="alert"
                    className="text-xs text-danger-text"
                  >
                    {errors[field.id]}
                  </span>
                ) : null}
              </div>
            );
          })}
          {/* A trap for bots: hidden from people and from assistive tools. */}
          <div aria-hidden="true" className="absolute -left-[9999px]">
            <Input
              tabIndex={-1}
              autoComplete="off"
              name="website"
              value={trap}
              onChange={(e) => setTrap(e.target.value)}
            />
          </div>
          {errors.form ? (
            <p role="alert" className="text-sm text-danger-text">
              {errors.form}
            </p>
          ) : null}
          <Button type="submit" disabled={busy} className="self-start">
            Send
          </Button>
        </form>
      </div>
    </main>
  );
}
