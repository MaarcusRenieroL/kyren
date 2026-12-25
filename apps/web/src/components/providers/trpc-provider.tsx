"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import { createTRPCClient, httpBatchStreamLink } from "@trpc/client";
import { FC, ReactNode, useState } from "react";
import superjson from "superjson";

import { makeQueryClient, TrpcProvider } from "@kyren/api/react";
import type { AppRouter } from "@kyren/api/server";
import { apiPath } from "~/src/lib/paths";

type Props = {
  children: ReactNode;
};

export const AppTRPCProvider: FC<Props> = ({ children }) => {
  const [queryClient] = useState(() => makeQueryClient());

  const [trpcClient] = useState(() =>
    createTRPCClient<AppRouter>({
      links: [
        httpBatchStreamLink({
          url: apiPath("/api/trpc"),
          transformer: superjson,
        }),
      ],
    }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <TrpcProvider trpcClient={trpcClient} queryClient={queryClient}>
        {children}
      </TrpcProvider>
    </QueryClientProvider>
  );
};
