import { TRPCError } from "@trpc/server";
import { and, eq } from "@kyren/db/drizzle";
import { payRuns } from "@kyren/db/schema";
import { z } from "zod";

import { permissionProcedure, type OrganizationContext } from "../../trpc";

export const PG_INT_MAX = 2_147_483_647;

/** Whole minor units (cents), kept within a Postgres integer. */
export const money = z.number().int().min(0).max(1_000_000_000);

const supportedCurrencies = new Set(
  (
    Intl as unknown as {
      supportedValuesOf?: (key: string) => string[];
    }
  ).supportedValuesOf?.("currency") ?? [],
);

export const currencyCode = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{3}$/, "Use a 3-letter currency code.")
  .refine(
    (code) => supportedCurrencies.size === 0 || supportedCurrencies.has(code),
    { message: "Enter a valid ISO currency code." },
  );

export const procedure = (
  permission: string,
  audit?: string[],
  also?: string[],
) =>
  permissionProcedure(permission, undefined, {
    module: "payroll",
    audit,
    also,
  });

/** Deductions and net pay for one line, in minor units. */
export function computePay(
  base: number,
  bonus: number,
  deductionRateBps: number,
) {
  const gross = base + bonus;
  const deductions = Math.round((gross * deductionRateBps) / 10_000);
  const net = gross - deductions;

  if (gross > PG_INT_MAX || deductions > PG_INT_MAX || net > PG_INT_MAX) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Total pay exceeds the maximum supported amount.",
    });
  }

  return { deductions, net };
}

export async function findRun(ctx: OrganizationContext, id: string) {
  const [run] = await ctx.db
    .select()
    .from(payRuns)
    .where(
      and(
        eq(payRuns.id, id),
        eq(payRuns.organizationId, ctx.activeOrganization.id),
      ),
    )
    .limit(1);

  if (!run) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Pay run not found." });
  }

  return run;
}

export function assertStatus(
  run: { status: string },
  expected: string,
  verb: string,
) {
  if (run.status !== expected) {
    throw new TRPCError({
      code: "CONFLICT",
      message: `Only a ${expected} pay run can be ${verb}.`,
    });
  }
}

/** Moves a run to its next status only if it is still in the expected one. */
export async function moveRun(
  tx: Parameters<Parameters<OrganizationContext["db"]["transaction"]>[0]>[0],
  run: { id: string },
  from: string,
  to: Partial<typeof payRuns.$inferInsert>,
  verb: string,
) {
  const moved = await tx
    .update(payRuns)
    .set(to)
    .where(and(eq(payRuns.id, run.id), eq(payRuns.status, from)))
    .returning({ id: payRuns.id });

  if (!moved.length) {
    throw new TRPCError({
      code: "CONFLICT",
      message: `Only a ${from} pay run can be ${verb}.`,
    });
  }
}
