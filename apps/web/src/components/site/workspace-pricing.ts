import type { ModuleId } from "@kyren/modules";

export const workspaceRate = 29; // USD per self-hosted workspace per month.
export const workspaceAnnualRate = workspaceRate * 10;

export const CUSTOM_CAP_MONTHLY = 89;
export const SCALE_MONTHLY = 149;
export const ANNUAL_MONTHS = 10;

export const MODULE_MONTHLY_RATES: Record<ModuleId, number> = {
  dashboard: 0,
  settings: 0,
  files: 5,
  whiteboards: 5,
  mail: 5,
  calendar: 5,
  projects: 7,
  tasks: 7,
  docs: 7,
  chat: 7,
  tickets: 12,
  hr: 15,
  admin: 15,
  payroll: 19,
};

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
});

export function dollars(amount: number): string {
  return usd.format(amount).replace(/\.00$/, "");
}

export function annualMonthlyEquiv(monthly: number): number {
  return Math.round(((monthly * ANNUAL_MONTHS) / 12) * 100) / 100;
}
