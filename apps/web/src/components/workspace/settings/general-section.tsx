"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { FC, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import {
  BlocksIcon,
  CheckIcon,
  CopyIcon,
  ShieldCheckIcon,
  SparklesIcon,
  UsersIcon,
} from "lucide-react";

import { useTrpcClient } from "@kyren/api/react";
import { toastError, toastSuccess } from "@kyren/ui/index";
import { Button } from "@kyren/ui/shadcn/button";
import { Input } from "@kyren/ui/shadcn/input";
import { Switch } from "@kyren/ui/shadcn/switch";

import { copyText } from "~/src/lib/clipboard";
import { trpcResult } from "~/src/lib/trpc-result";
import {
  GeneralSectionFormValues,
  generalSectionSchema,
} from "~/src/lib/zod-schema";

import {
  SettingsError,
  SettingsFooter,
  SettingsHeader,
  SettingsRow,
  SettingsTile,
} from "./settings-kit";

type Props = {
  organization: {
    name: string;
    slug: string;
    id: string;
  };
  stats?: {
    members: number;
    enabledModules: number;
  };
  policies?: {
    requireTwoFactor: boolean;
    aiEnabled: boolean;
  };
  userHasTwoFactor?: boolean;
};

export const GeneralSection: FC<Props> = ({
  organization,
  stats,
  policies,
  userHasTwoFactor = false,
}) => {
  const router = useRouter();
  const trpc = useTrpcClient();
  const [copiedSlug, setCopiedSlug] = useState(false);
  const [requireTwoFactor, setRequireTwoFactor] = useState(
    policies?.requireTwoFactor ?? false,
  );
  const [aiEnabled, setAiEnabled] = useState(policies?.aiEnabled ?? false);
  const [savingPolicy, setSavingPolicy] = useState<"2fa" | "ai" | null>(null);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<GeneralSectionFormValues>({
    resolver: zodResolver(generalSectionSchema),
    defaultValues: { name: organization.name },
    mode: "onTouched",
  });

  const watchedName = useWatch({ control, name: "name" }) ?? organization.name;
  const monogram = watchedName.trim().charAt(0).toUpperCase() || "K";

  const copySlug = async () => {
    const ok = await copyText(organization.slug);
    if (!ok) {
      toastError("Copy failed", "Select the identifier to copy it.");
      return;
    }
    setCopiedSlug(true);
    setTimeout(() => setCopiedSlug(false), 1800);
  };

  const save = async (values: GeneralSectionFormValues) => {
    const { error } = await trpcResult(
      trpc.organization.update.mutate({ name: values.name }),
    );

    if (error) {
      toastError(error.statusText, error.message);

      return;
    }

    toastSuccess("Saved", "Organization name updated.");
    reset(values);
    router.refresh();
  };

  const toggleTwoFactorPolicy = async (next: boolean) => {
    setSavingPolicy("2fa");
    const { error } = await trpcResult(
      trpc.organization.setTwoFactorPolicy.mutate({ required: next }),
    );
    setSavingPolicy(null);

    if (error) {
      toastError(error.statusText, error.message);
      return;
    }

    setRequireTwoFactor(next);
    toastSuccess(
      next ? "Two-factor required" : "Two-factor optional",
      next
        ? "All members must use an authenticator app."
        : "Members can choose whether to use two-factor.",
    );
    router.refresh();
  };

  const toggleAiPolicy = async (next: boolean) => {
    setSavingPolicy("ai");
    const { error } = await trpcResult(
      trpc.organization.setAiPolicy.mutate({ enabled: next }),
    );
    setSavingPolicy(null);

    if (error) {
      toastError(error.statusText, error.message);
      return;
    }

    setAiEnabled(next);
    toastSuccess(
      next ? "AI features enabled" : "AI features disabled",
      next
        ? "Summaries, triage, and briefings are now available."
        : "Workspace text will not be sent to AI models.",
    );
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-6">
      <SettingsHeader
        eyebrow="ORGANIZATION"
        title="General"
        description={`The name, identifier, and workspace policies for ${organization.name}.`}
      />

      <div className="tile flex flex-wrap items-center gap-4 rounded-xl border border-hairline bg-surface p-5">
        <span
          aria-hidden="true"
          className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-hairline bg-sunken font-display text-lg font-semibold text-ink"
        >
          {monogram}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-lg font-semibold text-ink">
            {watchedName.trim() || organization.name}
          </p>
          <p className="truncate font-mono text-xs text-ink-3">
            kyren.app/{organization.slug}
          </p>
        </div>
        {stats ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-sunken/70 px-3 py-1 font-mono text-xs text-ink-2">
              <UsersIcon className="size-3.5 text-ink-3" aria-hidden="true" />
              {stats.members} {stats.members === 1 ? "member" : "members"}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-sunken/70 px-3 py-1 font-mono text-xs text-ink-2">
              <BlocksIcon className="size-3.5 text-ink-3" aria-hidden="true" />
              {stats.enabledModules} modules active
            </span>
          </div>
        ) : null}
      </div>

      <form
        noValidate
        onSubmit={handleSubmit(save)}
        className="flex flex-col gap-6"
      >
        <SettingsTile>
          <SettingsRow label="Name" htmlFor="organization-name">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="flex size-(--control-h) shrink-0 items-center justify-center rounded-lg border border-hairline bg-sunken font-mono text-xs font-semibold text-ink"
              >
                {monogram}
              </span>
              <Controller
                name="name"
                control={control}
                render={({ field }) => (
                  <Input
                    id="organization-name"
                    autoComplete="organization"
                    aria-invalid={Boolean(errors.name) || undefined}
                    aria-describedby={
                      errors.name ? "organization-name-error" : undefined
                    }
                    {...field}
                  />
                )}
              />
            </div>
            <SettingsError id="organization-name-error">
              {errors.name?.message}
            </SettingsError>
          </SettingsRow>
          <SettingsRow
            label="Workspace identifier"
            htmlFor="organization-slug"
            description="Your workspace identifier."
          >
            <div className="flex h-(--control-h) items-center overflow-hidden rounded-md border border-hairline bg-hover font-mono text-sm">
              <Input
                appearance="native"
                id="organization-slug"
                value={organization.slug}
                readOnly
                aria-describedby="organization-slug-hint"
                className="h-full min-w-0 flex-1 bg-transparent px-2.5 text-ink-2 outline-none"
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => void copySlug()}
                aria-label="Copy workspace identifier"
                className="mr-1 h-7 gap-1 px-2 font-sans text-xs text-ink-2 hover:text-ink"
              >
                {copiedSlug ? (
                  <>
                    <CheckIcon className="size-3.5 text-success-text" />
                    Copied
                  </>
                ) : (
                  <>
                    <CopyIcon className="size-3.5" />
                    Copy
                  </>
                )}
              </Button>
            </div>
            <p
              id="organization-slug-hint"
              className="text-[13px] leading-5 text-ink-3"
            >
              Read-only for now. Contact support to change your workspace URL.
            </p>
          </SettingsRow>
          <SettingsFooter
            dirty={isDirty}
            changes={isDirty ? 1 : 0}
            errors={errors.name ? 1 : 0}
            saving={isSubmitting}
            onDiscard={() => reset({ name: organization.name })}
          />
        </SettingsTile>
      </form>

      <SettingsTile>
        <SettingsRow
          label={
            <span className="flex items-center gap-2">
              <ShieldCheckIcon
                className="size-4 text-ink-3"
                aria-hidden="true"
              />
              Require two-factor sign-in
            </span>
          }
          description="Require every member to set up an authenticator app before accessing the workspace."
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col gap-1">
              <span
                className={
                  requireTwoFactor
                    ? "w-fit rounded-full bg-success-subtle px-2.5 py-0.5 font-mono text-[11px] font-medium text-success-text"
                    : "w-fit rounded-full bg-sunken px-2.5 py-0.5 font-mono text-[11px] text-ink-3"
                }
              >
                {requireTwoFactor ? "Required for all members" : "Optional"}
              </span>
              {!userHasTwoFactor && !requireTwoFactor ? (
                <span className="text-xs text-ink-3">
                  Enable two-factor on your own Security page first.
                </span>
              ) : null}
            </div>
            <Switch
              aria-label="Require two-factor sign-in"
              checked={requireTwoFactor}
              disabled={savingPolicy === "2fa"}
              onCheckedChange={(checked) => void toggleTwoFactorPolicy(checked)}
            />
          </div>
        </SettingsRow>
        <SettingsRow
          label={
            <span className="flex items-center gap-2">
              <SparklesIcon className="size-4 text-ink-3" aria-hidden="true" />
              Workspace AI features
            </span>
          }
          description="Allow workspace text (tasks, docs, chat, tickets) to be used for summaries, triage, and briefings."
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span
              className={
                aiEnabled
                  ? "w-fit rounded-full bg-success-subtle px-2.5 py-0.5 font-mono text-[11px] font-medium text-success-text"
                  : "w-fit rounded-full bg-sunken px-2.5 py-0.5 font-mono text-[11px] text-ink-3"
              }
            >
              {aiEnabled ? "Enabled" : "Off by default"}
            </span>
            <Switch
              aria-label="Enable workspace AI features"
              checked={aiEnabled}
              disabled={savingPolicy === "ai"}
              onCheckedChange={(checked) => void toggleAiPolicy(checked)}
            />
          </div>
        </SettingsRow>
      </SettingsTile>
    </div>
  );
};
