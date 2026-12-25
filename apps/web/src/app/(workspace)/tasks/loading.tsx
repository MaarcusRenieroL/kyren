import { PageSkeleton } from "@kyren/ui/components/skeletons";
import { TasksTableSkeleton } from "~/src/features/tasks/components/workspace/tasks-table-skeleton";

export default function Loading() {
  return (
    <PageSkeleton toolbar>
      <TasksTableSkeleton />
    </PageSkeleton>
  );
}
