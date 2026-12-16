"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Trash2Icon } from "lucide-react";

import { useTrpcClient } from "@kyren/api/react";
import { toastError, toastSuccess } from "@kyren/ui/lib/toast";
import { Badge } from "@kyren/ui/shadcn/badge";
import { Button } from "@kyren/ui/shadcn/button";
import { Input } from "@kyren/ui/shadcn/input";

export function EmailSuppressions() {
  const trpc = useTrpcClient();
  const [search, setSearch] = useState("");
  const [busyEmail, setBusyEmail] = useState<string | null>(null);

  const {
    data,
    isLoading: loading,
    refetch,
  } = useQuery({
    queryKey: ["platform", "email", search.trim()],
    queryFn: () =>
      trpc.platform.email.list.query({
        search: search.trim() || undefined,
      }),
  });

  const remove = async (email: string) => {
    setBusyEmail(email);
    try {
      await trpc.platform.email.remove.mutate({ email });
      toastSuccess(`Removed ${email} from suppression list`);
      void refetch();
    } catch (error) {
      toastError(error, "Could not remove suppression");
    } finally {
      setBusyEmail(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl text-ink">Email Suppressions</h1>
          <p className="text-sm text-ink-2">
            Hard-bounced or spam-complained addresses automatically blocked from
            outbound delivery.
          </p>
        </div>
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter by email address..."
          aria-label="Filter suppressed emails"
          className="max-w-xs"
        />
      </div>

      {loading && !data ? (
        <div className="h-40 animate-pulse rounded-xl border border-hairline bg-surface" />
      ) : !data || data.length === 0 ? (
        <div className="rounded-xl border border-hairline bg-surface p-6 text-sm text-ink-3">
          No suppressed addresses found.
        </div>
      ) : (
        <div className="divide-y divide-hairline rounded-xl border border-hairline bg-surface">
          {data.map((row) => (
            <div
              key={row.email}
              className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
            >
              <div className="min-w-0">
                <div className="truncate font-mono text-ink">{row.email}</div>
                <div className="mt-0.5 flex items-center gap-2 text-xs text-ink-3">
                  <Badge variant="secondary">{row.reason}</Badge>
                  <span>
                    Added {new Date(row.createdAt).toLocaleDateString()}
                  </span>
                </div>
              </div>
              <Button
                size="sm"
                variant="outline"
                disabled={busyEmail === row.email}
                onClick={() => void remove(row.email)}
              >
                <Trash2Icon className="mr-1.5 size-3.5" />
                Clear
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
