import { router } from "../trpc";
import { taskBulkProcedures } from "./task/bulk";
import { taskCreateProcedures } from "./task/create";
import { taskLifecycleProcedures } from "./task/lifecycle";
import { taskOverviewProcedures } from "./task/overview";
import { taskQueryProcedures } from "./task/queries";
import { taskSubtaskProcedures } from "./task/subtasks";
import { taskUpdateProcedures } from "./task/update";

export const taskRouter = router({
  ...taskBulkProcedures,
  ...taskCreateProcedures,
  ...taskSubtaskProcedures,
  ...taskQueryProcedures,
  ...taskOverviewProcedures,
  ...taskUpdateProcedures,
  ...taskLifecycleProcedures,
});
