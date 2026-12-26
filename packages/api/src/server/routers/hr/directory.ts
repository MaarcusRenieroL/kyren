import { and, asc, eq, isNull, sql } from "@kyren/db/drizzle";
import { employees, members, users } from "@kyren/db/schema";
import { currentEmployee, manager } from "./employees";
import { procedure } from "./types";

export const hrDirectoryProcedures = {
  directory: procedure("hr.view").query(async ({ ctx }) => {
    const rows = await ctx.db
      .select({ employee: employees, managerName: manager.name })
      .from(employees)
      .leftJoin(manager, eq(manager.id, employees.managerId))
      .where(eq(employees.organizationId, ctx.activeOrganization.id))
      .orderBy(asc(employees.name))
      .limit(500);
    const mine = await currentEmployee(ctx);
    const canManage = await ctx.permissions.can("hr.manage");

    // Everyone else gets what the permission promises: name, title, team and
    // location. Contact details, dates and who is leaving stay with HR, and
    // former employees are not listed.
    const visible = canManage
      ? rows
      : rows.filter(({ employee }) => employee.status !== "former");

    let unlinkedCount = 0;
    if (canManage) {
      const [counts] = await ctx.db
        .select({ count: sql<number>`count(*)::int` })
        .from(members)
        .leftJoin(
          employees,
          and(
            eq(employees.memberId, members.id),
            eq(employees.organizationId, ctx.activeOrganization.id),
          ),
        )
        .where(
          and(
            eq(members.organizationId, ctx.activeOrganization.id),
            isNull(employees.id),
          ),
        );
      unlinkedCount = counts?.count ?? 0;
    }

    return {
      canManage,
      unlinkedCount,
      myEmployeeId: mine?.id ?? null,
      people: visible.map(({ employee, managerName }) => {
        const own = mine?.id === employee.id;
        const full = canManage || own;

        return {
          id: employee.id,
          name: employee.name,
          email: full ? employee.email : null,
          jobTitle: employee.jobTitle,
          department: employee.department,
          location: employee.location,
          status:
            full || employee.status !== "leaving" ? employee.status : "active",
          startDate: full ? employee.startDate : null,
          endDate: full ? employee.endDate : null,
          annualLeaveDays: full ? employee.annualLeaveDays : null,
          annualLeaveCarryOverDays: full
            ? employee.annualLeaveCarryOverDays
            : null,
          annualLeaveAccrual: full ? employee.annualLeaveAccrual : null,
          managerId: employee.managerId,
          managerName: managerName ?? null,
          memberId: employee.memberId,
        };
      }),
    };
  }),

  /** Accounts that do not have an employee record yet, for linking. */
  unlinkedMembers: procedure("hr.manage").query(async ({ ctx }) => {
    return ctx.db
      .select({ id: members.id, name: users.name, email: users.email })
      .from(members)
      .innerJoin(users, eq(users.id, members.userId))
      .leftJoin(
        employees,
        and(
          eq(employees.memberId, members.id),
          eq(employees.organizationId, ctx.activeOrganization.id),
        ),
      )
      .where(
        and(
          eq(members.organizationId, ctx.activeOrganization.id),
          isNull(employees.id),
        ),
      )
      .orderBy(asc(users.name))
      .limit(500);
  }),

  /** Creates linked HR directory records for any unlinked organization members. */
  syncMembers: procedure("hr.manage", ["employee.added"]).mutation(
    async ({ ctx }) => {
      const organizationId = ctx.activeOrganization.id;
      const unlinked = await ctx.db
        .select({
          memberId: members.id,
          name: users.name,
          email: users.email,
        })
        .from(members)
        .innerJoin(users, eq(users.id, members.userId))
        .leftJoin(
          employees,
          and(
            eq(employees.memberId, members.id),
            eq(employees.organizationId, organizationId),
          ),
        )
        .where(
          and(eq(members.organizationId, organizationId), isNull(employees.id)),
        )
        .limit(500);

      if (unlinked.length === 0) {
        await ctx.audit.record(ctx.db, {
          action: "employee.added",
          target: {
            id: organizationId,
            label: "No new workspace members synced",
          },
          metadata: { synced: true, created: 0 },
        });
        return { created: 0 };
      }

      const inserted = await ctx.db
        .insert(employees)
        .values(
          unlinked.map((row) => ({
            organizationId,
            memberId: row.memberId,
            name: row.name.trim() || row.email || "Team member",
            email: row.email || null,
            jobTitle: "",
            status: "active" as const,
            startDate: null,
          })),
        )
        .onConflictDoNothing({
          target: [employees.organizationId, employees.memberId],
        })
        .returning({ id: employees.id });

      await ctx.audit.record(ctx.db, {
        action: "employee.added",
        target: {
          id: organizationId,
          label:
            inserted.length > 0
              ? `Synced ${inserted.length} workspace members`
              : "No new workspace members synced",
        },
        metadata: { synced: true, created: inserted.length },
      });

      return { created: inserted.length };
    },
  ),
};
