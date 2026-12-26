"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { SearchIcon, XIcon } from "lucide-react";

import { useTrpcClient } from "@kyren/api/react";
import { Checkbox } from "@kyren/ui/shadcn/checkbox";
import { Input } from "@kyren/ui/shadcn/input";
import { Label } from "@kyren/ui/shadcn/label";
import { toastError, toastSuccess } from "@kyren/ui/index";

import { Shell, Loading, Stat, dateFormat, useAdminData } from "./admin-shell";

export function AdminSecurity() {
  const { data, failed } = useAdminData("security");
  const trpc = useTrpcClient();
  const [required, setRequired] = useState<boolean | null>(null);
  const requireTwoFactor = required ?? data?.requireTwoFactor ?? false;
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [ai, setAi] = useState<boolean | null>(null);
  const aiEnabled = ai ?? data?.aiEnabled ?? false;
  const [savingAi, setSavingAi] = useState(false);
  const [search, setSearch] = useState("");

  const filteredPrivileged = useMemo(() => {
    if (!data) return [];
    const needle = search.trim().toLowerCase();
    if (!needle) return data.privileged;
    return data.privileged.filter((person) =>
      [person.name, person.email, person.role]
        .join(" ")
        .toLowerCase()
        .includes(needle),
    );
  }, [data, search]);

  async function changeAi(next: boolean) {
    if (savingAi) return;
    setSavingAi(true);
    try {
      await trpc.organization.setAiPolicy.mutate({ enabled: next });
      setAi(next);
      toastSuccess(next ? "AI features are on" : "AI features are off");
    } catch (error) {
      toastError(error, "Could not change the AI setting.");
    } finally {
      setSavingAi(false);
    }
  }

  async function changePolicy(next: boolean) {
    if (savingPolicy) return;
    setSavingPolicy(true);
    try {
      await trpc.organization.setTwoFactorPolicy.mutate({ required: next });
      setRequired(next);
      toastSuccess(
        next
          ? "Two-factor is now required"
          : "Two-factor is no longer required",
      );
    } catch (error) {
      toastError(error, "Could not change the requirement.");
    } finally {
      setSavingPolicy(false);
    }
  }

  const twoFactorPct =
    data && data.memberCount > 0
      ? Math.round((data.withTwoFactor / data.memberCount) * 100)
      : 0;

  return (
    <Shell>
      {!data ? (
        <Loading failed={failed} />
      ) : (
        <>
          <dl className="grid gap-4 sm:grid-cols-3">
            <Stat
              label="Owners and admins"
              value={String(data.privileged.length)}
            />
            <Stat
              label="Failed sign-ins, 7 days"
              value={String(data.failedSignIns)}
            />
            <Stat
              label="Invitations older than 7 days"
              value={String(data.staleInvitations.length)}
            />
          </dl>

          <section
            aria-labelledby="policy"
            className="flex flex-col gap-3 rounded-xl border border-hairline bg-surface p-4"
          >
            <h2 id="policy" className="text-sm font-semibold text-ink">
              Two-factor sign-in
            </h2>
            <Label className="flex items-start gap-3 text-sm">
              <Checkbox
                className="mt-0.5"
                disabled={savingPolicy}
                checked={requireTwoFactor}
                onCheckedChange={(checked) =>
                  void changePolicy(checked === true)
                }
              />
              <span>
                <span className="block text-ink">
                  Require two-factor sign-in for everyone
                </span>
                <span className="text-xs text-ink-3">
                  {data.withTwoFactor} of {data.memberCount} people have it on.
                  Others are asked to turn it on before they can continue.
                </span>
              </span>
            </Label>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-sunken">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${twoFactorPct}%` }}
              />
            </div>
          </section>

          <section
            aria-labelledby="ai"
            className="flex flex-col gap-2 rounded-xl border border-hairline bg-surface p-4"
          >
            <h2 id="ai" className="text-sm font-semibold text-ink">
              AI features
            </h2>
            <Label className="flex items-start gap-3 text-sm">
              <Checkbox
                className="mt-0.5"
                disabled={savingAi}
                checked={aiEnabled}
                onCheckedChange={(checked) => void changeAi(checked === true)}
              />
              <span>
                <span className="block text-ink">
                  Let AI summarize and translate workspace text
                </span>
                <span className="text-xs text-ink-3">
                  When on, the chat or ticket text you ask about is sent to
                  Anthropic to produce the answer. Each use is listed in the
                  audit log by feature, never with the text. Off by default.
                </span>
              </span>
            </Label>
          </section>

          <section aria-labelledby="keys" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="keys" className="text-sm font-semibold text-ink">
                Who can administer
              </h2>
              {data.privileged.length > 3 ? (
                <div className="relative w-full sm:w-64">
                  <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-ink-2" />
                  <Input
                    aria-label="Filter administrators"
                    placeholder="Filter by name or email..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="h-8 pl-8 pr-7 text-xs"
                  />
                  {search ? (
                    <button
                      type="button"
                      aria-label="Clear filter"
                      onClick={() => setSearch("")}
                      className="absolute top-1/2 right-2 -translate-y-1/2 text-ink-2 hover:text-ink"
                    >
                      <XIcon className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
            <ul className="divide-y divide-hairline rounded-xl border border-hairline bg-surface">
              {filteredPrivileged.map((person) => (
                <li
                  key={person.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-ink">
                      {person.name}
                    </span>
                    <span className="text-xs text-ink-3">{person.email}</span>
                  </span>
                  <span className="flex items-center gap-2">
                    {!person.verified ? (
                      <span className="rounded-full bg-tint-sun px-2 py-0.5 text-xs">
                        Email not verified
                      </span>
                    ) : null}
                    <span className="rounded-full bg-sunken px-2 py-0.5 text-xs capitalize">
                      {person.role}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </section>

          {data.staleInvitations.length ? (
            <section aria-labelledby="stale" className="flex flex-col gap-3">
              <h2 id="stale" className="text-sm font-semibold text-ink">
                Invitations still waiting
              </h2>
              <ul className="divide-y divide-hairline rounded-xl border border-hairline bg-surface">
                {data.staleInvitations.map((invite) => (
                  <li
                    key={invite.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
                  >
                    <span className="truncate text-ink">{invite.email}</span>
                    <span className="text-xs text-ink-3">
                      {invite.role} ·{" "}
                      {dateFormat.format(new Date(invite.createdAt))}
                    </span>
                  </li>
                ))}
              </ul>
              <Link
                href="/settings/organization/members"
                className="text-xs text-ink-2 underline-offset-4 hover:text-ink hover:underline"
              >
                Manage invitations in Members
              </Link>
            </section>
          ) : null}
        </>
      )}
    </Shell>
  );
}
