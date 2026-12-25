import { useMemo } from "react";
import { UserIcon } from "lucide-react";
import { PriorityGlyph } from "@kyren/ui/components/status-glyph";
import { ActorAvatar } from "~/src/components/actor-avatar";
import type { WorkspaceTask } from "~/src/features/tasks/lib/types";
import type { TaskGroup } from "./../task-workspace-header";
import type { Swimlane } from "./types";

export function useSwimlanes(
  tasks: WorkspaceTask[],
  group: TaskGroup,
  isSwimlaneMode: boolean,
): Swimlane[] {
  return useMemo(() => {
    if (!isSwimlaneMode) return [];

    if (group === "assignee") {
      const map = new Map<string, { title: string; tasks: WorkspaceTask[] }>();
      const unassignedTasks: WorkspaceTask[] = [];

      for (const t of tasks) {
        if (
          !t.assigneeUserId &&
          (!t.assignee || t.assignee.toLowerCase() === "unassigned")
        ) {
          unassignedTasks.push(t);
        } else {
          const key = t.assigneeUserId ?? `name:${t.assignee}`;
          const existing = map.get(key);
          if (existing) {
            existing.tasks.push(t);
          } else {
            map.set(key, { title: t.assignee, tasks: [t] });
          }
        }
      }

      const lanes: Swimlane[] = [];
      const sortedAssignees = Array.from(map.entries()).sort((a, b) =>
        a[1].title.localeCompare(b[1].title),
      );

      for (const [
        key,
        { title: assignee, tasks: laneTasks },
      ] of sortedAssignees) {
        lanes.push({
          id: `assignee-${key}`,
          title: assignee,
          icon: <ActorAvatar name={assignee} size={20} />,
          tasks: laneTasks,
          totalPoints: laneTasks.reduce(
            (acc, t) => acc + (t.estimatePoints ?? 0),
            0,
          ),
        });
      }

      if (unassignedTasks.length > 0) {
        lanes.push({
          id: "assignee-unassigned",
          title: "Unassigned",
          icon: (
            <div className="flex size-5 items-center justify-center rounded-full bg-sunken border border-hairline text-ink-3">
              <UserIcon className="size-3" />
            </div>
          ),
          tasks: unassignedTasks,
          totalPoints: unassignedTasks.reduce(
            (acc, t) => acc + (t.estimatePoints ?? 0),
            0,
          ),
        });
      }

      return lanes;
    }

    if (group === "priority") {
      const priorities: Array<{
        id: "high" | "medium" | "low";
        label: string;
      }> = [
        { id: "high", label: "High Priority" },
        { id: "medium", label: "Medium Priority" },
        { id: "low", label: "Low Priority" },
      ];

      return priorities.map(({ id, label }) => {
        const laneTasks = tasks.filter((t) => t.priority === id);
        return {
          id: `priority-${id}`,
          title: label,
          icon: <PriorityGlyph priority={id} size={15} decorative />,
          tasks: laneTasks,
          totalPoints: laneTasks.reduce(
            (acc, t) => acc + (t.estimatePoints ?? 0),
            0,
          ),
        };
      });
    }

    if (group === "project") {
      const map = new Map<string, { title: string; tasks: WorkspaceTask[] }>();
      for (const t of tasks) {
        const projId = t.projectId || "general";
        const projName = t.projectName || "General";
        const existing = map.get(projId);
        if (existing) {
          existing.tasks.push(t);
        } else {
          map.set(projId, { title: projName, tasks: [t] });
        }
      }

      const lanes: Swimlane[] = [];
      const sortedProjects = Array.from(map.entries()).sort((a, b) =>
        a[1].title.localeCompare(b[1].title),
      );

      for (const [
        projId,
        { title: proj, tasks: laneTasks },
      ] of sortedProjects) {
        lanes.push({
          id: `project-${projId}`,
          title: proj,
          icon: (
            <span className="flex size-5 items-center justify-center rounded bg-tint-projects font-mono text-[9px] font-semibold text-ink">
              {proj.charAt(0).toUpperCase()}
            </span>
          ),
          tasks: laneTasks,
          totalPoints: laneTasks.reduce(
            (acc, t) => acc + (t.estimatePoints ?? 0),
            0,
          ),
        });
      }

      return lanes;
    }

    return [];
  }, [group, isSwimlaneMode, tasks]);
}
