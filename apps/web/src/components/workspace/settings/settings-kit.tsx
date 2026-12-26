import { Label } from "@kyren/ui/shadcn/label";
import type { ReactNode } from "react";

import { cn } from "@kyren/ui/lib/utils";
import { Button } from "@kyren/ui/shadcn/button";

import { HideWhenFramed } from "./frames";

/** The top of a settings page: mono eyebrow, 22/600 title, one sentence. */
export function SettingsHeader({
  eyebrow,
  title,
  description,
  tone = "default",
}: {
  eyebrow: string;
  title: string;
  description?: ReactNode;
  tone?: "default" | "danger";
}) {
  // Inside the Team and Overview frames the frame carries the title.
  return (
    <HideWhenFramed
      fallback={
        description ? (
          <p className="w-full text-[15px] leading-[22px] text-ink-2">
            {description}
          </p>
        ) : null
      }
    >
      <header className="flex flex-col gap-1.5">
        <span
          className={cn(
            "eyebrow tracking-[0.08em]",
            tone === "danger" && "text-danger-text",
          )}
        >
          {eyebrow}
        </span>
        <h2 className="font-display text-2xl leading-7 font-semibold tracking-tight text-ink">
          {title}
        </h2>
        {description ? (
          <p className="max-w-2xl text-sm leading-6 text-ink-2">
            {description}
          </p>
        ) : null}
      </header>
    </HideWhenFramed>
  );
}

/** A tile of form rows separated by hairlines. */
export function SettingsTile({
  children,
  className,
  tone = "default",
}: {
  children: ReactNode;
  className?: string;
  tone?: "default" | "danger";
}) {
  return (
    <section
      className={cn(
        "tile divide-y divide-hairline/60 overflow-hidden rounded-xl border border-hairline bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.03)]",
        tone === "danger" && "border-danger/35",
        className,
      )}
    >
      {children}
    </section>
  );
}

/** One row: the label and its hint on the left, the control on the right. */
export function SettingsRow({
  label,
  description,
  htmlFor,
  children,
  className,
}: {
  label: ReactNode;
  description?: ReactNode;
  htmlFor?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid items-start gap-2.5 px-6 py-5 sm:grid-cols-[220px_minmax(0,1fr)] sm:gap-8",
        className,
      )}
    >
      <div className="flex flex-col gap-0.5">
        {htmlFor ? (
          <Label htmlFor={htmlFor} className="text-sm font-medium text-ink">
            {label}
          </Label>
        ) : (
          <span className="text-sm font-medium text-ink">{label}</span>
        )}
        {description ? (
          <span className="text-[13px] leading-5 text-ink-3">
            {description}
          </span>
        ) : null}
      </div>
      <div className="flex min-w-0 flex-col gap-1.5">{children}</div>
    </div>
  );
}

export function SettingsError({
  id,
  children,
}: {
  id?: string;
  children?: string;
}) {
  return children ? (
    <p id={id} role="alert" className="text-[13px] leading-5 text-danger-text">
      {children}
    </p>
  ) : null;
}

/** "N unsaved changes", Discard, and the one violet Save. */
export function SettingsFooter({
  dirty,
  changes,
  errors = 0,
  saving,
  onDiscard,
  saveLabel = "Save changes",
}: {
  dirty: boolean;
  changes: number;
  errors?: number;
  saving?: boolean;
  onDiscard: () => void;
  saveLabel?: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 bg-sunken/50 px-6 py-3.5">
      <p
        className={cn(
          "flex items-center gap-2 text-[13px]",
          errors > 0 ? "text-danger-text" : "text-ink-3",
        )}
        aria-live="polite"
      >
        <span
          aria-hidden="true"
          className={cn(
            "size-1.5 rounded-full",
            errors > 0
              ? "bg-danger"
              : dirty
                ? "bg-warning"
                : "bg-hairline-strong",
          )}
        />
        {errors > 0
          ? `Fix ${errors} field${errors === 1 ? "" : "s"} to save`
          : dirty
            ? `${changes} unsaved change${changes === 1 ? "" : "s"}`
            : "No changes yet"}
      </p>
      <span className="flex-1" />
      {dirty ? (
        <Button
          variant="custom"
          type="button"
          onClick={onDiscard}
          className="inline-flex h-(--control-h) items-center rounded-full px-4 text-sm text-ink-2 outline-none transition-colors hover:bg-hover hover:text-ink focus-visible:ring-2 focus-visible:ring-ring"
        >
          Discard
        </Button>
      ) : null}
      <SaveButton
        saving={saving}
        disabled={!dirty || Boolean(saving) || errors > 0}
        label={saveLabel}
      />
    </div>
  );
}

function SaveButton({
  saving,
  disabled,
  label,
}: {
  saving?: boolean;
  disabled?: boolean;
  label: string;
}) {
  return (
    <Button type="submit" loading={saving} disabled={disabled}>
      {label}
    </Button>
  );
}
