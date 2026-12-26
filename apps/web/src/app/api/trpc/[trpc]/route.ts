import { randomUUID } from "node:crypto";

import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import {
  appRouter,
  reportError,
  runWithRequestContext,
} from "@kyren/api/server";

import { apiPath } from "~/src/lib/paths";
import { createRequestContext } from "~/src/lib/request-context";

const handler = async (request: Request) => {
  const requestId = request.headers.get("x-request-id")?.trim() || randomUUID();

  const response = await runWithRequestContext({ requestId }, () =>
    fetchRequestHandler({
      endpoint: apiPath("/api/trpc"),
      req: request,
      router: appRouter,
      onError({ error, path }) {
        if (error.code === "INTERNAL_SERVER_ERROR") {
          void reportError("trpc", error.cause ?? error, { path, requestId });
        }
      },
      createContext: () => createRequestContext(request),
    }),
  );

  const headers = new Headers(response.headers);

  headers.set("x-request-id", requestId);

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
};

export { handler as GET, handler as POST };
