import { AsyncLocalStorage } from "node:async_hooks";

export type RequestTelemetryContext = {
  requestId: string;
  organizationId?: string | null;
  userId?: string | null;
  trpcPath?: string;
  startedAt?: number;
};

type TelemetryGlobals = typeof globalThis & {
  __kyrenTelemetryAls?: AsyncLocalStorage<RequestTelemetryContext>;
};

const g = globalThis as TelemetryGlobals;

function storage(): AsyncLocalStorage<RequestTelemetryContext> {
  if (!g.__kyrenTelemetryAls) {
    g.__kyrenTelemetryAls = new AsyncLocalStorage<RequestTelemetryContext>();
  }

  return g.__kyrenTelemetryAls;
}

/** Runs `fn` with a request-scoped telemetry context available via `getRequestContext()`. */
export function runWithRequestContext<T>(
  context: RequestTelemetryContext,
  fn: () => T,
): T {
  return storage().run(
    {
      startedAt: Date.now(),
      ...context,
    },
    fn,
  );
}

/** Returns the active request telemetry context, if running inside `runWithRequestContext()`. */
export function getRequestContext(): RequestTelemetryContext | undefined {
  return storage().getStore();
}

type LogLevel = "info" | "warn" | "error";

function emit(
  level: LogLevel,
  scope: string,
  message: string,
  meta?: Record<string, unknown>,
): void {
  const ctx = getRequestContext();
  const payload = {
    level,
    scope,
    message,
    ...(ctx?.requestId ? { requestId: ctx.requestId } : {}),
    ...(ctx?.organizationId ? { organizationId: ctx.organizationId } : {}),
    ...(ctx?.userId ? { userId: ctx.userId } : {}),
    ...(ctx?.trpcPath ? { trpcPath: ctx.trpcPath } : {}),
    ...meta,
  };

  const line = JSON.stringify(payload);

  if (level === "error") {
    console.error(line);
  } else if (level === "warn") {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export function logInfo(
  scope: string,
  message: string,
  meta?: Record<string, unknown>,
): void {
  emit("info", scope, message, meta);
}

export function logWarn(
  scope: string,
  message: string,
  meta?: Record<string, unknown>,
): void {
  emit("warn", scope, message, meta);
}

export function logError(
  scope: string,
  message: string,
  meta?: Record<string, unknown>,
): void {
  emit("error", scope, message, meta);
}
