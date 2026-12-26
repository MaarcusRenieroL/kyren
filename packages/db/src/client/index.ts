import "dotenv/config";
import { drizzle } from "drizzle-orm/node-postgres";
import { attachDatabasePool } from "@vercel/functions";
import { Pool } from "pg";
import * as schema from "../schema";
import { dbEnv } from "../env";

const isVercel = process.env.VERCEL === "1";
const isTest = process.env.NODE_ENV === "test";
const configuredMax = Number(process.env.DATABASE_POOL_MAX);
const configuredStatementTimeout = Number(
  process.env.DATABASE_STATEMENT_TIMEOUT_MS,
);
const defaultMax = isVercel ? 5 : 20;

const globalForDb = globalThis as typeof globalThis & {
  __kyrenDbPool?: Pool;
  __kyrenDbPoolErrorHooked?: boolean;
};

// Each Vercel function instance has its own pool. Keep its default small
// because all instances share the database's connection budget. Locally/long-lived,
// reuse one pool on globalThis across HMR/module reloads so connections do not leak.
const pool =
  (!isVercel ? globalForDb.__kyrenDbPool : undefined) ??
  new Pool({
    connectionString: dbEnv.DATABASE_URL,
    max:
      Number.isSafeInteger(configuredMax) && configuredMax > 0
        ? configuredMax
        : defaultMax,
    // A saturated or cold database must fail fast rather than hold a page's
    // response open indefinitely.
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: isVercel ? 5_000 : 30_000,
    ...(!isTest && {
      statement_timeout:
        Number.isSafeInteger(configuredStatementTimeout) &&
        configuredStatementTimeout > 0
          ? configuredStatementTimeout
          : 15_000,
    }),
  });

if (!globalForDb.__kyrenDbPoolErrorHooked) {
  pool.on("error", (err) => {
    console.error(
      JSON.stringify({
        level: "error",
        scope: "db.pool",
        message: err.message,
      }),
    );
  });
  globalForDb.__kyrenDbPoolErrorHooked = true;
}

if (!isVercel) {
  globalForDb.__kyrenDbPool = pool;
}

if (isVercel) {
  attachDatabasePool(pool);
}

/** Drains the Postgres connection pool during graceful server shutdown. */
export async function closeDatabasePool(): Promise<void> {
  try {
    await pool.end();
  } finally {
    globalForDb.__kyrenDbPool = undefined;
    globalForDb.__kyrenDbPoolErrorHooked = false;
  }
}

export const db = drizzle({
  client: pool,
  schema,
});
