type ShutdownGlobals = typeof globalThis & {
  __kyrenShutdownRegistered?: boolean;
};

/**
 * Registers graceful shutdown hooks on the Node.js server runtime so SIGTERM
 * and SIGINT drain Postgres and Redis connections cleanly instead of dropping
 * in-flight requests.
 */
export async function registerNodeInstrumentation() {
  const g = globalThis as ShutdownGlobals;

  if (g.__kyrenShutdownRegistered) {
    return;
  }
  g.__kyrenShutdownRegistered = true;

  const { validateServerEnv } = await import("@kyren/utils/env-schema");
  const envCheck = validateServerEnv();

  for (const warning of envCheck.warnings) {
    console.warn(
      JSON.stringify({ level: "warn", scope: "env", message: warning }),
    );
  }

  for (const error of envCheck.errors) {
    console.error(
      JSON.stringify({ level: "error", scope: "env", message: error }),
    );
  }

  let shuttingDown = false;

  const shutdown = async (signal: string) => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;

    console.log(
      JSON.stringify({
        level: "info",
        scope: "shutdown",
        message: `Received ${signal}, draining connections`,
      }),
    );

    const [{ closeRedisClients }, { closeDatabasePool }] = await Promise.all([
      import("@kyren/api/redis"),
      import("@kyren/db"),
    ]);

    await Promise.allSettled([closeRedisClients(), closeDatabasePool()]);
    process.exit(0);
  };

  process.once("SIGTERM", () => {
    void shutdown("SIGTERM");
  });
  process.once("SIGINT", () => {
    void shutdown("SIGINT");
  });
}
