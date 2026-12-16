"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  ActivityIcon,
  AlertTriangleIcon,
  Building2Icon,
  HardDriveIcon,
  UsersIcon,
} from "lucide-react";

import { useTrpcClient } from "@kyren/api/react";
import { Badge } from "@kyren/ui/shadcn/badge";
import { Button } from "@kyren/ui/shadcn/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@kyren/ui/shadcn/card";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(1)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

export function ExecutiveDashboard() {
  const trpc = useTrpcClient();
  const {
    data,
    isLoading: loading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["platform", "executive-summary"],
    queryFn: () => trpc.platform.health.executiveSummary.query(),
    staleTime: 15_000,
  });
  const reload = () => void refetch();

  if (loading && !data) {
    return (
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-28 animate-pulse rounded-xl border border-hairline bg-surface"
          />
        ))}
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-xl border border-hairline bg-surface p-6">
        <p className="text-sm text-ink-2">
          Could not load platform executive summary.
        </p>
        <Button size="sm" variant="outline" className="mt-3" onClick={reload}>
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl text-ink">
            Product Owner Overview
          </h1>
          <p className="text-sm text-ink-2">
            Live multi-tenant growth, resource consumption, and operational
            health across Kyren.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/platform/tenants">Manage tenants</Link>
          </Button>
          <Button size="sm" variant="ghost" onClick={reload}>
            Refresh
          </Button>
        </div>
      </div>

      {/* Panel 1: Growth & Activation */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-ink-2">
              Organizations
            </CardTitle>
            <Building2Icon className="size-4 text-ink-3" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold text-ink">
              {data.growth.totalOrgs}
            </div>
            <p className="mt-1 text-xs text-ink-3">
              {data.growth.activeOrgs} active · {data.growth.suspendedOrgs}{" "}
              suspended
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-ink-2">
              Users & 24h Active
            </CardTitle>
            <UsersIcon className="size-4 text-ink-3" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold text-ink">
              {data.growth.totalUsers}
            </div>
            <p className="mt-1 text-xs text-ink-3">
              {data.growth.activeUsers24h} active in 24h · +
              {data.growth.signups7d} in 7d
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-ink-2">
              Storage Footprint
            </CardTitle>
            <HardDriveIcon className="size-4 text-ink-3" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold text-ink">
              {formatBytes(data.resources.totalStorageBytes)}
            </div>
            <p className="mt-1 text-xs text-ink-3">
              {data.resources.totalFiles} active files across tenants
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-ink-2">
              System Health
            </CardTitle>
            <ActivityIcon className="size-4 text-ink-3" />
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2 text-2xl font-semibold text-ink">
              <span>{data.health.databaseMs}ms</span>
              {data.health.maintenanceEnabled ? (
                <Badge variant="destructive">Maintenance</Badge>
              ) : null}
            </div>
            <p className="mt-1 text-xs text-ink-3">
              {data.health.pendingJobs} pending · {data.health.deadJobs} dead
              jobs
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Panels 2 & 3: Top Tenants by Resource Burn + Recent Platform Audit */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold">
              Top Tenants by Storage & Headcount
            </CardTitle>
          </CardHeader>
          <CardContent>
            {data.resources.topOrgs.length === 0 ? (
              <p className="text-sm text-ink-3">No organizations yet.</p>
            ) : (
              <div className="divide-y divide-hairline">
                {data.resources.topOrgs.map((org) => (
                  <div
                    key={org.id}
                    className="flex items-center justify-between py-2.5 text-sm"
                  >
                    <div>
                      <Link
                        href={`/platform/tenants/${org.id}`}
                        className="font-medium text-ink hover:underline"
                      >
                        {org.name}
                      </Link>
                      <div className="font-mono text-xs text-ink-3">
                        /{org.slug} · {org.membersCount} members
                      </div>
                    </div>
                    <span className="font-mono text-xs text-ink-2">
                      {formatBytes(org.storageBytes)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <AlertTriangleIcon className="size-4 text-ink-3" />
              Recent Operator Events
            </CardTitle>
            <Link
              href="/platform/audit"
              className="text-xs text-signal hover:underline"
            >
              Full trail
            </Link>
          </CardHeader>
          <CardContent>
            {data.recentEvents.length === 0 ? (
              <p className="text-sm text-ink-3">No operator events logged.</p>
            ) : (
              <div className="divide-y divide-hairline">
                {data.recentEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between gap-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-mono font-medium text-ink">
                        {ev.action}
                      </div>
                      <div className="truncate text-ink-3">
                        {ev.actorEmail}
                        {ev.label ? ` · ${ev.label}` : ""}
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] text-ink-3">
                      {new Date(ev.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
