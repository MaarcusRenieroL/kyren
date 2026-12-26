"use client";

import { useRouter } from "next/navigation";
import { FC, useState } from "react";
import {
  ArrowLeftRightIcon,
  CheckSquareIcon,
  FileTextIcon,
  FolderKanbanIcon,
  InfoIcon,
  LogOutIcon,
  Trash2Icon,
  UsersIcon,
} from "lucide-react";

import { useTrpcClient } from "@kyren/api/react";
import { authClient } from "@kyren/auth/client";
import { toastError, toastSuccess } from "@kyren/ui/index";
import { Button } from "@kyren/ui/shadcn/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@kyren/ui/shadcn/select";

import { trpcResult } from "~/src/lib/trpc-result";

import { SettingsHeader } from "./settings-kit";
import { DeleteOrgDialog, LeaveOrgDialog } from "./danger-dialogs";

type OrganizationRole = "owner" | "admin" | "member";

type Props = {
  organizationRole: OrganizationRole;
  totalMembers: number;
  organization: { id: string; name: string };
  /** Admins the owner could hand the organization to. */
  admins: Array<{ id: string; name: string }>;
  counts: { projects: number; tasks: number; docs: number };
};

export const DangerZoneSection: FC<Props> = ({
  organizationRole,
  totalMembers,
  organization,
  admins,
  counts,
}) => {
  const router = useRouter();
  const trpc = useTrpcClient();
  const isOwner = organizationRole === "owner";

  const [transferTo, setTransferTo] = useState("");
  const [transferring, setTransferring] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [working, setWorking] = useState(false);

  const transfer = async () => {
    setTransferring(true);

    const { error } = await trpcResult(
      trpc.member.transferOwnership.mutate({ memberId: transferTo }),
    );

    setTransferring(false);

    if (error) {
      toastError(error.statusText, error.message);
      return;
    }

    toastSuccess("Ownership transferred", "You are now an admin.");
    router.refresh();
  };

  const deleteOrganization = async () => {
    setWorking(true);

    const { error } = await trpcResult(trpc.organization.delete.mutate());

    if (error) {
      setWorking(false);
      toastError(error.statusText, error.message);
      return;
    }

    toastSuccess("Organization deleted", "Everyone’s access has ended.");
    router.replace("/");
    router.refresh();
  };

  const leave = async () => {
    setWorking(true);

    const { error } = await authClient.organization.leave({
      organizationId: organization.id,
    });

    if (error) {
      setWorking(false);
      toastError(error.statusText, error.message);
      return;
    }

    toastSuccess("You left the organization");
    router.replace("/");
    router.refresh();
  };

  const closeDialogs = () => {
    setDeleteOpen(false);
    setLeaveOpen(false);
    setTyped("");
    setWorking(false);
  };

  const stats = [
    [totalMembers, "people"],
    [counts.projects, "projects"],
    [counts.tasks, "tasks"],
    [counts.docs, "docs"],
  ] as const;

  const metricCards = [
    { label: "People", value: totalMembers, Icon: UsersIcon },
    { label: "Projects", value: counts.projects, Icon: FolderKanbanIcon },
    { label: "Tasks", value: counts.tasks, Icon: CheckSquareIcon },
    { label: "Docs", value: counts.docs, Icon: FileTextIcon },
  ] as const;

  return (
    <div className="flex flex-col gap-6">
      <SettingsHeader
        tone="danger"
        eyebrow="DANGER ZONE"
        title="Delete or transfer"
        description={
          isOwner
            ? "These actions affect everyone in the organization."
            : "You can leave this organization. An owner can change anything else."
        }
      />

      {isOwner ? (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {metricCards.map(({ label, value, Icon }) => (
              <div
                key={label}
                className="flex items-center gap-3 rounded-xl border border-hairline bg-surface px-4 py-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-hairline bg-sunken text-ink-2">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="font-mono text-lg leading-none font-semibold text-ink tabular-nums">
                    {value}
                  </p>
                  <p className="mt-1 font-mono text-[11px] tracking-[0.06em] text-ink-3 uppercase">
                    {label}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <section className="overflow-hidden rounded-xl border border-hairline bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline/60 bg-sunken/35 px-6 py-4">
              <div className="flex items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-hairline bg-surface text-ink-2">
                  <ArrowLeftRightIcon className="size-4" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-ink">
                    Transfer ownership
                  </h3>
                  <p className="text-xs text-ink-3">
                    Make an admin the owner. You become an admin.
                  </p>
                </div>
              </div>
              <span className="rounded-full border border-hairline bg-surface px-2.5 py-1 font-mono text-[11px] text-ink-2">
                Owner → Admin
              </span>
            </div>

            <div className="p-6">
              {admins.length === 0 ? (
                <div className="flex items-center gap-2.5 rounded-lg border border-hairline bg-sunken/40 px-4 py-3 text-sm text-ink-2">
                  <InfoIcon
                    className="size-4 shrink-0 text-ink-3"
                    aria-hidden="true"
                  />
                  <span>
                    Promote someone to admin first, then you can hand over
                    ownership.
                  </span>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Select value={transferTo} onValueChange={setTransferTo}>
                      <SelectTrigger
                        aria-label="New owner"
                        className="w-full sm:w-72"
                      >
                        <SelectValue placeholder="Choose an admin" />
                      </SelectTrigger>
                      <SelectContent>
                        {admins.map((admin) => (
                          <SelectItem key={admin.id} value={admin.id}>
                            {admin.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      variant="outline"
                      loading={transferring}
                      disabled={!transferTo}
                      onClick={transfer}
                    >
                      Transfer
                    </Button>
                  </div>
                  <p className="text-xs text-ink-3">
                    You immediately become an admin and keep access to this
                    workspace.
                  </p>
                </div>
              )}
            </div>
          </section>

          <section className="overflow-hidden rounded-xl border border-danger/40 bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-danger/20 bg-danger-subtle/60 px-6 py-4">
              <div className="flex items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-danger/30 bg-surface text-danger-text">
                  <Trash2Icon className="size-4" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-danger-text">
                    Delete organization
                  </h3>
                  <p className="text-xs text-ink-2">
                    Permanently delete {organization.name} and all its data.
                  </p>
                </div>
              </div>
              <span className="rounded-full border border-danger/30 bg-surface px-2.5 py-1 font-mono text-[11px] text-danger-text">
                Irreversible
              </span>
            </div>

            <div className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between">
              <ul className="list-disc space-y-1 pl-4 text-[13px] text-ink-2">
                <li>Everyone loses access right away.</li>
                <li>
                  All projects, tasks, docs, and files are permanently deleted.
                </li>
                <li>This action cannot be undone or recovered.</li>
              </ul>
              <Button
                variant="destructive"
                className="shrink-0"
                onClick={() => setDeleteOpen(true)}
              >
                Delete organization
              </Button>
            </div>
          </section>
        </>
      ) : (
        <section className="overflow-hidden rounded-xl border border-danger/40 bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-danger/20 bg-danger-subtle/60 px-6 py-4">
            <div className="flex items-center gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-danger/30 bg-surface text-danger-text">
                <LogOutIcon className="size-4" aria-hidden="true" />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-danger-text">
                  Leave organization
                </h3>
                <p className="text-xs text-ink-2">
                  Remove yourself from {organization.name}.
                </p>
              </div>
            </div>
            <span className="rounded-full border border-danger/30 bg-surface px-2.5 py-1 font-mono text-[11px] text-ink-2">
              {Math.max(totalMembers - 1, 0)} others unaffected
            </span>
          </div>

          <div className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between">
            <ul className="list-disc space-y-1 pl-4 text-[13px] text-ink-2">
              <li>You lose access to its projects, tasks, and docs.</li>
              <li>You’ll need a new invitation from an admin to rejoin.</li>
            </ul>
            <Button
              variant="destructive"
              className="shrink-0"
              onClick={() => setLeaveOpen(true)}
            >
              Leave organization
            </Button>
          </div>
        </section>
      )}

      <DeleteOrgDialog
        open={deleteOpen}
        onClose={closeDialogs}
        organizationName={organization.name}
        stats={stats}
        typed={typed}
        onTypedChange={setTyped}
        working={working}
        onDelete={deleteOrganization}
      />

      <LeaveOrgDialog
        open={leaveOpen}
        onClose={closeDialogs}
        organizationName={organization.name}
        totalMembers={totalMembers}
        typed={typed}
        onTypedChange={setTyped}
        working={working}
        onLeave={leave}
      />
    </div>
  );
};
