"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ClockIcon, LockIcon, ShieldIcon } from "lucide-react";
import { authClient } from "@kyren/auth/client";
import { toastError, toastSuccess } from "@kyren/ui/index";
import { Input } from "@kyren/ui/shadcn/input";
import { ActorAvatar } from "~/src/components/actor-avatar";

import {
  SettingsError,
  SettingsFooter,
  SettingsHeader,
  SettingsRow,
  SettingsTile,
} from "../settings-kit";

export function ProfileSection({
  name,
  email,
  organizationName,
  role = "member",
  timeZone = "UTC",
}: {
  name: string;
  email: string;
  organizationName: string;
  role?: string;
  timeZone?: string;
}) {
  const router = useRouter();
  const [saved, setSaved] = useState(name);
  const [value, setValue] = useState(name);
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const invalid = value.trim().length < 2;
  const error =
    touched && invalid
      ? "Add your name. Teammates see it on tasks, comments and mentions."
      : undefined;
  const dirty = value.trim() !== saved;
  const displayName = value.trim() || saved || email;
  const firstName = displayName.split(/\s+/)[0] || displayName;
  const roleLabel = role.charAt(0).toUpperCase() + role.slice(1);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setTouched(true);

    if (invalid) return;

    setSaving(true);

    const { error: failure } = await authClient.updateUser({
      name: value.trim(),
    });

    setSaving(false);

    if (failure) {
      toastError(failure, "Could not save your name");
      return;
    }

    setSaved(value.trim());
    toastSuccess("Saved", "Your name is updated.");
    router.refresh();
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-6">
      <SettingsHeader
        eyebrow="ACCOUNT"
        title="Profile"
        description={`How you appear to people in ${organizationName}.`}
      />

      <div className="tile flex flex-wrap items-center gap-4 rounded-xl border border-hairline bg-surface p-5">
        <ActorAvatar name={displayName} size={52} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-lg font-semibold text-ink">
            {displayName}
          </p>
          <p className="truncate font-mono text-xs text-ink-3">{email}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-sunken/70 px-3 py-1 font-mono text-xs text-ink-2">
            <ShieldIcon className="size-3.5 text-ink-3" aria-hidden="true" />
            {roleLabel}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-sunken/70 px-3 py-1 font-mono text-xs text-ink-2">
            <ClockIcon className="size-3.5 text-ink-3" aria-hidden="true" />
            {timeZone}
          </span>
        </div>
      </div>

      <SettingsTile>
        <SettingsRow label="Full name" htmlFor="profile-name">
          <Input
            id="profile-name"
            value={value}
            autoComplete="name"
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={error ? "profile-name-error" : undefined}
            onChange={(event) => setValue(event.target.value)}
            onBlur={() => setTouched(true)}
          />
          <SettingsError id="profile-name-error">{error}</SettingsError>
        </SettingsRow>
        <SettingsRow label="Email" htmlFor="profile-email">
          <div className="relative">
            <Input
              id="profile-email"
              value={email}
              readOnly
              aria-describedby="profile-email-hint"
              className="bg-hover pr-9 font-mono text-sm"
            />
            <LockIcon
              className="absolute top-1/2 right-3 size-3.5 -translate-y-1/2 text-ink-3"
              aria-hidden="true"
            />
          </div>
          <p
            id="profile-email-hint"
            className="text-[13px] leading-5 text-ink-3"
          >
            Your email is how you sign in, so it can’t be changed here.
          </p>
        </SettingsRow>
        <SettingsRow
          label="Teammate preview"
          description="How your name and @mention appear in comments and chat."
        >
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-hairline bg-sunken/50 px-3.5 py-2.5 text-sm">
            <ActorAvatar name={displayName} size={26} />
            <span className="font-medium text-ink">{displayName}</span>
            <span className="rounded-sm bg-signal/12 px-1.5 py-0.5 font-mono text-xs font-medium text-signal">
              @{firstName}
            </span>
          </div>
        </SettingsRow>
        <SettingsFooter
          dirty={dirty}
          changes={dirty ? 1 : 0}
          errors={touched && invalid ? 1 : 0}
          saving={saving}
          onDiscard={() => {
            setValue(saved);
            setTouched(false);
          }}
        />
      </SettingsTile>
    </form>
  );
}
