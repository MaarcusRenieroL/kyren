import { eq, sql } from "@kyren/db/drizzle";
import { employees } from "@kyren/db/schema";
import { z } from "zod";

import { enforceRateLimit } from "../../rate-limit";
import { employeeBaseInput, procedure } from "./types";

function dedupKey(row: {
  email?: string | null;
  name: string;
  startDate?: string | null;
  jobTitle?: string | null;
}): string {
  if (row.email) return `email:${row.email.toLowerCase()}`;

  return `noemail:${row.name.trim().toLowerCase()}\0${row.startDate ?? ""}\0${(row.jobTitle ?? "").trim().toLowerCase()}`;
}

export const hrImportProcedures = {
  /**
   * Adds people from a spreadsheet, all or nothing. Rows whose email is already
   * on file (or repeated in the file) are skipped, so re-uploading is safe.
   */
  importEmployees: procedure("hr.manage", ["employee.added"])
    .input(
      z.object({
        rows: z
          .array(
            employeeBaseInput.pick({
              name: true,
              email: true,
              jobTitle: true,
              department: true,
              location: true,
              startDate: true,
            }),
          )
          .min(1, "Add at least one row.")
          .max(200, "Import up to 200 people at a time."),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const organizationId = ctx.activeOrganization.id;

      await enforceRateLimit(ctx.db, `api:import-people:${ctx.user.id}`, {
        max: 20,
        windowMs: 60 * 60 * 1000,
      });

      return ctx.db.transaction(async (tx) => {
        // One import at a time per organization, so two uploads can't both
        // pass the duplicate check.
        await tx.execute(
          sql`select pg_advisory_xact_lock(hashtextextended(${`employees:${organizationId}`}, 0))`,
        );

        const existing = await tx
          .select({
            email: employees.email,
            name: employees.name,
            startDate: employees.startDate,
            jobTitle: employees.jobTitle,
          })
          .from(employees)
          .where(eq(employees.organizationId, organizationId));
        const seen = new Set(existing.map(dedupKey));
        let created = 0;
        let skipped = 0;

        for (const row of input.rows) {
          const key = dedupKey(row);

          if (seen.has(key)) {
            skipped += 1;
            continue;
          }
          seen.add(key);

          const [added] = await tx
            .insert(employees)
            .values({ ...row, organizationId })
            .returning({ id: employees.id });

          await ctx.audit.record(tx, {
            action: "employee.added",
            target: { id: added!.id, label: row.name },
            metadata: { imported: true },
          });
          created += 1;
        }

        if (created === 0) {
          await ctx.audit.record(tx, {
            action: "employee.added",
            target: { id: organizationId, label: "No new people imported" },
            metadata: { imported: true, created: 0, skipped },
          });
        }

        return { created, skipped };
      });
    }),
};
