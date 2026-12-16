"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { LifeBuoyIcon } from "lucide-react";

import { useTrpcClient } from "@kyren/api/react";
import { toastError, toastSuccess } from "@kyren/ui/lib/toast";
import { Badge } from "@kyren/ui/shadcn/badge";
import { Button } from "@kyren/ui/shadcn/button";

type Status = "open" | "in_progress" | "resolved";

export function PlatformSupportQueue() {
  const trpc = useTrpcClient();
  const [filter, setFilter] = useState<Status | undefined>(undefined);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["platform", "support", filter ?? "all"],
    queryFn: () =>
      trpc.platform.support.list.query(filter ? { status: filter } : undefined),
  });

  const setStatus = async (id: string, status: Status) => {
    try {
      await trpc.platform.support.updateStatus.mutate({ id, status });
      toastSuccess(`Ticket marked ${status.replace("_", " ")}`);
      void refetch();
    } catch (error) {
      toastError(error, "Could not update ticket status");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl text-ink">
            Kyren Product Support Queue
          </h1>
          <p className="text-sm text-ink-2">
            Bug reports and workspace requests submitted directly from customer
            organizations.
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {(
            [
              { label: "All", value: undefined },
              { label: "Open", value: "open" },
              { label: "In progress", value: "in_progress" },
              { label: "Resolved", value: "resolved" },
            ] as const
          ).map((item) => (
            <Button
              key={item.label}
              size="sm"
              variant={filter === item.value ? "default" : "outline"}
              onClick={() => setFilter(item.value)}
            >
              {item.label}
            </Button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="h-36 animate-pulse rounded-xl border border-hairline bg-surface" />
      ) : !data || data.length === 0 ? (
        <div className="rounded-xl border border-hairline bg-surface p-6 text-sm text-ink-3">
          No Kyren support tickets in this view.
        </div>
      ) : (
        <div className="divide-y divide-hairline rounded-xl border border-hairline bg-surface">
          {data.map((ticket) => (
            <div key={ticket.id} className="space-y-2 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <LifeBuoyIcon className="size-4 text-signal" />
                  <span className="font-medium text-ink">{ticket.subject}</span>
                  <Badge variant="secondary">{ticket.priority}</Badge>
                  <Badge
                    variant={
                      ticket.status === "resolved" ? "outline" : "default"
                    }
                  >
                    {ticket.status.replace("_", " ")}
                  </Badge>
                </div>
                <span className="font-mono text-xs text-ink-3">
                  {ticket.reporterEmail} ·{" "}
                  {new Date(ticket.createdAt).toLocaleDateString()}
                </span>
              </div>
              <p className="text-sm text-ink-2">{ticket.body}</p>
              <div className="flex items-center gap-2 pt-1">
                {ticket.status !== "in_progress" ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void setStatus(ticket.id, "in_progress")}
                  >
                    Start
                  </Button>
                ) : null}
                {ticket.status !== "resolved" ? (
                  <Button
                    size="sm"
                    variant="default"
                    onClick={() => void setStatus(ticket.id, "resolved")}
                  >
                    Resolve
                  </Button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
