"use client";

import { FC, useCallback, useEffect, useState } from "react";
import { ShieldIcon } from "lucide-react";
import { useTrpcClient } from "@kyren/api/react";
import { toastError, toastSuccess } from "@kyren/ui/index";
import { Button } from "@kyren/ui/shadcn/button";
import { Skeleton } from "@kyren/ui/shadcn/skeleton";
import { usePermission } from "~/src/components/permissions/permission-provider";
import { trpcResult } from "~/src/lib/trpc-result";

import {
  noTeam,
  type Access,
  type Option,
  type Visibility,
} from "./access/types";
import { VisibilityPicker } from "./access/visibility-picker";
import { AssignmentsList } from "./access/assignments-list";

export const ProjectAccessSection: FC<{ slug: string }> = ({ slug }) => {
  const trpc = useTrpcClient();
  const [access, setAccess] = useState<Access | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [visibility, setVisibility] = useState<Visibility>("organization");
  const [teamId, setTeamId] = useState(noTeam);
  const [people, setPeople] = useState<Option[]>([]);
  const [teamOptions, setTeamOptions] = useState<Option[]>([]);
  const [principal, setPrincipal] = useState("");
  const [roleId, setRoleId] = useState("");
  const [adding, setAdding] = useState(false);
  const [savingVisibility, setSavingVisibility] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [busyAssignmentId, setBusyAssignmentId] = useState<string | null>(null);

  const canManage = usePermission("projects.settings.manage", {
    projectId: access?.projectId,
  });
  const canAssign = usePermission("projects.members.manage", {
    projectId: access?.projectId,
  });
  const canViewMembers = usePermission("members.view");
  const canViewTeams = usePermission("teams.view");

  const load = useCallback(async () => {
    setLoadError(null);
    const { data, error } = await trpcResult(
      trpc.project.getAccess.query({ slug }),
    );

    if (error) {
      setLoadError(error.message || "Could not load project access settings.");
      toastError(error.statusText, error.message);
      return;
    }

    setAccess(data as Access);
    setVisibility(data.visibility as Visibility);
    setTeamId(data.teamId ?? noTeam);
  }, [trpc, slug]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const needMembers = canAssign && canViewMembers;
    const needTeams = (canAssign || canManage) && canViewTeams;
    if (!needMembers && !needTeams) return;

    void Promise.all([
      needMembers
        ? trpcResult(trpc.member.getMembers.query())
        : Promise.resolve({ data: [] }),
      needTeams
        ? trpcResult(trpc.team.getAll.query())
        : Promise.resolve({ data: [] }),
    ]).then(([members, teamList]) => {
      if (needMembers) {
        setPeople(
          (members.data ?? []).map((member) => ({
            id: `user:${member.userId}`,
            label: member.name || member.email,
          })),
        );
      }
      if (needTeams) {
        setTeamOptions(
          (teamList.data ?? []).map((team) => ({
            id: team.id,
            label: team.name,
          })),
        );
      }
    });
  }, [canAssign, canManage, canViewMembers, canViewTeams, trpc]);

  if (loadError && !access) {
    return (
      <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-hairline bg-surface p-6 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-sm font-semibold text-ink">
            Couldn’t load access settings
          </h2>
          <p className="mt-1 text-[13px] text-ink-3">{loadError}</p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void load()}
        >
          Try again
        </Button>
      </div>
    );
  }

  if (!access) {
    return <Skeleton className="h-64 w-full" />;
  }

  const resolvedTeamOptions: Option[] =
    access.teamId && !teamOptions.some((option) => option.id === access.teamId)
      ? [
          {
            id: access.teamId,
            label: access.teamName ?? "Assigned team",
          },
          ...teamOptions,
        ]
      : teamOptions;

  const saveVisibility = async () => {
    if (savingVisibility) return;
    setSavingVisibility(true);
    try {
      const { error } = await trpcResult(
        trpc.project.updateAccess.mutate({
          slug,
          visibility,
          teamId: teamId === noTeam ? null : teamId,
        }),
      );

      if (error) {
        toastError(error.statusText, error.message);
        return;
      }

      toastSuccess("Project access updated");
      await load();
    } finally {
      setSavingVisibility(false);
    }
  };

  const assign = async () => {
    if (assigning) return;
    setAssigning(true);
    try {
      const [type, id] = principal.split(":") as ["user" | "team", string];
      const { error } = await trpcResult(
        trpc.permissions.assignments.assign.mutate({
          roleId,
          principalType: type,
          principalId: id,
          scopeType: "project",
          scopeId: access.projectId,
        }),
      );

      if (error) {
        toastError(error.statusText, error.message);
        return;
      }

      toastSuccess("Role assigned");
      setPrincipal("");
      setRoleId("");
      setAdding(false);
      await load();
    } finally {
      setAssigning(false);
    }
  };

  const unassign = async (assignmentId: string) => {
    if (busyAssignmentId) return;
    setBusyAssignmentId(assignmentId);
    try {
      const { error } = await trpcResult(
        trpc.permissions.assignments.unassign.mutate({ assignmentId }),
      );

      if (error) {
        toastError(error.statusText, error.message);
        return;
      }

      toastSuccess("Role removed");
      await load();
    } finally {
      setBusyAssignmentId(null);
    }
  };

  const changeRole = async (
    assignment: Access["assignments"][number],
    nextRoleId: string,
  ) => {
    if (nextRoleId === assignment.roleId || busyAssignmentId) return;
    setBusyAssignmentId(assignment.id);

    try {
      const added = await trpcResult(
        trpc.permissions.assignments.assign.mutate({
          roleId: nextRoleId,
          principalType: assignment.principalType,
          principalId: assignment.principalId,
          scopeType: "project",
          scopeId: access.projectId,
        }),
      );

      if (added.error) {
        toastError(added.error.statusText, added.error.message);
        return;
      }

      const removed = await trpcResult(
        trpc.permissions.assignments.unassign.mutate({
          assignmentId: assignment.id,
        }),
      );

      if (removed.error) {
        const addedId = (added.data as { id?: string } | undefined)?.id;
        if (addedId) {
          await trpcResult(
            trpc.permissions.assignments.unassign.mutate({
              assignmentId: addedId,
            }),
          );
        }
        toastError(removed.error.statusText, removed.error.message);
      } else {
        toastSuccess("Role changed");
      }

      await load();
    } finally {
      setBusyAssignmentId(null);
    }
  };

  const invalidTeamVisibility = visibility === "team" && teamId === noTeam;
  const visibilityChanged =
    visibility !== access.visibility ||
    (teamId === noTeam ? null : teamId) !== access.teamId;

  return (
    <div className="flex w-full flex-col gap-6">
      <section className="overflow-hidden rounded-xl border border-hairline bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline/60 bg-sunken/35 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-hairline bg-surface text-ink-2">
              <ShieldIcon className="size-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-ink">
                Access &amp; visibility
              </h2>
              <p className="text-xs text-ink-3">
                Control who in the workspace can discover and open this project.
              </p>
            </div>
          </div>
          <span className="rounded-full border border-hairline bg-surface px-2.5 py-0.5 font-mono text-[11px] text-ink-2 capitalize">
            {access.visibility}
          </span>
        </div>

        <div className="flex flex-col gap-6 p-6">
          <VisibilityPicker
            visibility={visibility}
            onVisibilityChange={setVisibility}
            teamId={teamId}
            onTeamIdChange={setTeamId}
            teamOptions={resolvedTeamOptions}
            canManage={canManage}
          />
        </div>

        {canManage && visibilityChanged ? (
          <div
            role="status"
            className="flex flex-wrap items-center gap-3 border-t border-hairline/60 bg-sunken/50 px-6 py-3.5 motion-safe:animate-fade-up"
          >
            <span
              aria-hidden="true"
              className="size-1.5 rounded-full bg-warning"
            />
            <span className="text-[13px] text-ink-2">
              You changed who can see this project.
            </span>
            <span className="flex-1" />
            <Button
              variant="ghost"
              disabled={savingVisibility}
              onClick={() => {
                setVisibility(access.visibility);
                setTeamId(access.teamId ?? noTeam);
              }}
            >
              Discard
            </Button>
            <Button
              onClick={saveVisibility}
              disabled={savingVisibility || invalidTeamVisibility}
            >
              {savingVisibility ? "Saving..." : "Save visibility"}
            </Button>
          </div>
        ) : null}
      </section>

      <AssignmentsList
        access={access}
        canAssign={canAssign}
        adding={adding}
        onToggleAdding={() => setAdding((value) => !value)}
        principal={principal}
        onPrincipalChange={setPrincipal}
        roleId={roleId}
        onRoleIdChange={setRoleId}
        people={people}
        teamOptions={teamOptions}
        onAssign={assign}
        onUnassign={unassign}
        onChangeRole={changeRole}
        assigning={assigning}
        busyAssignmentId={busyAssignmentId}
      />
    </div>
  );
};
