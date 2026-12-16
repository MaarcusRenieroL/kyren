import { TRPCError } from "@trpc/server";
import { and, eq } from "@kyren/db/drizzle";
import { employeeBankDetails, employees } from "@kyren/db/schema";
import { decryptField, encryptField } from "@kyren/utils/field-crypto";
import { z } from "zod";

import { permissionProcedure } from "../../trpc";

const uuid = z.string().uuid();

export const payrollBankDetailsProcedures = {
  bankDetailsGet: permissionProcedure("payroll.view", undefined, {
    module: "payroll",
  })
    .input(z.object({ employeeId: uuid }))
    .query(async ({ ctx, input }) => {
      const [row] = await ctx.db
        .select({
          employeeId: employeeBankDetails.employeeId,
          accountHolder: employeeBankDetails.accountHolder,
          bankName: employeeBankDetails.bankName,
          last4: employeeBankDetails.last4,
          currency: employeeBankDetails.currency,
          updatedAt: employeeBankDetails.updatedAt,
        })
        .from(employeeBankDetails)
        .where(
          and(
            eq(employeeBankDetails.organizationId, ctx.activeOrganization.id),
            eq(employeeBankDetails.employeeId, input.employeeId),
          ),
        )
        .limit(1);

      return row ?? null;
    }),

  bankDetailsUpsert: permissionProcedure("payroll.manage", undefined, {
    module: "payroll",
    fresh: true,
    audit: ["payroll.bank_details_updated"],
  })
    .input(
      z.object({
        employeeId: uuid,
        accountHolder: z.string().trim().min(1).max(120),
        bankName: z.string().trim().min(1).max(120),
        accountNumber: z.string().trim().min(4).max(34),
        routingCode: z.string().trim().min(2).max(24),
        currency: z
          .string()
          .trim()
          .regex(/^[A-Z]{3}$/)
          .default("USD"),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const [emp] = await ctx.db
        .select({ id: employees.id, name: employees.name })
        .from(employees)
        .where(
          and(
            eq(employees.id, input.employeeId),
            eq(employees.organizationId, ctx.activeOrganization.id),
          ),
        )
        .limit(1);

      if (!emp) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Employee not found.",
        });
      }

      const encryptedAccountNumber = encryptField(input.accountNumber);
      const encryptedRoutingCode = encryptField(input.routingCode);

      if (!encryptedAccountNumber || !encryptedRoutingCode) {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: "Field encryption key is not configured.",
        });
      }

      const last4 = input.accountNumber.slice(-4);

      return ctx.db.transaction(async (tx) => {
        const [saved] = await tx
          .insert(employeeBankDetails)
          .values({
            employeeId: emp.id,
            organizationId: ctx.activeOrganization.id,
            accountHolder: input.accountHolder,
            bankName: input.bankName,
            encryptedAccountNumber,
            encryptedRoutingCode,
            last4,
            currency: input.currency,
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: employeeBankDetails.employeeId,
            set: {
              accountHolder: input.accountHolder,
              bankName: input.bankName,
              encryptedAccountNumber,
              encryptedRoutingCode,
              last4,
              currency: input.currency,
              updatedAt: new Date(),
            },
          })
          .returning({
            employeeId: employeeBankDetails.employeeId,
            accountHolder: employeeBankDetails.accountHolder,
            bankName: employeeBankDetails.bankName,
            last4: employeeBankDetails.last4,
            currency: employeeBankDetails.currency,
            updatedAt: employeeBankDetails.updatedAt,
          });

        await ctx.audit.record(tx, {
          action: "payroll.bank_details_updated",
          target: { id: emp.id, label: emp.name },
        });

        return saved!;
      });
    }),

  bankDetailsReveal: permissionProcedure("payroll.approve", undefined, {
    module: "payroll",
    fresh: true,
    audit: ["payroll.bank_details_revealed"],
  })
    .input(z.object({ employeeId: uuid }))
    .mutation(async ({ ctx, input }) => {
      const [row] = await ctx.db
        .select()
        .from(employeeBankDetails)
        .where(
          and(
            eq(employeeBankDetails.organizationId, ctx.activeOrganization.id),
            eq(employeeBankDetails.employeeId, input.employeeId),
          ),
        )
        .limit(1);

      if (!row) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Bank details not found.",
        });
      }

      await ctx.audit.record(ctx.db, {
        action: "payroll.bank_details_revealed",
        target: { id: row.employeeId, label: row.accountHolder },
      });

      return {
        accountHolder: row.accountHolder,
        bankName: row.bankName,
        accountNumber: decryptField(row.encryptedAccountNumber),
        routingCode: decryptField(row.encryptedRoutingCode),
        currency: row.currency,
      };
    }),
};
