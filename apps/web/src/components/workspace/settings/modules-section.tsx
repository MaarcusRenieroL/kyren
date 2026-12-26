"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FC, useCallback, useEffect, useState } from "react";
import { ArrowRightIcon, LinkIcon, SearchIcon } from "lucide-react";

import { useTrpcClient } from "@kyren/api/react";
import { EmptyState } from "@kyren/ui/components/empty-state";
import { TintChip } from "@kyren/ui/components/tile";
import { toastError, toastSuccess } from "@kyren/ui/index";
import { cn } from "@kyren/ui/lib/utils";
import { Button } from "@kyren/ui/shadcn/button";
import { Input } from "@kyren/ui/shadcn/input";
import { Skeleton } from "@kyren/ui/shadcn/skeleton";
import { Switch } from "@kyren/ui/shadcn/switch";

import { getModuleIcon } from "~/src/lib/module-icons";
import { SettingsHeader } from "./settings-kit";
import {
  dependencyLine,
  tints,
  type ModuleList,
  type ModuleRow,
} from "./modules/modules-config";
import { PlannedModules } from "./modules/planned-modules";

const CATEGORY_MAP: Record<string, "core" | "collab" | "ops"> = {
  dashboard: "core",
  settings: "core",
  projects: "core",
  tasks: "core",
  docs: "collab",
  chat: "collab",
  files: "collab",
  calendar: "collab",
  whiteboards: "collab",
  mail: "ops",
  tickets: "ops",
  hr: "ops",
  payroll: "ops",
  admin: "ops",
};

const MODULE_HREF: Record<string, string> = {
  projects: "/projects",
  tasks: "/tasks",
  docs: "/docs",
  chat: "/chat",
  files: "/files",
  calendar: "/calendar",
  whiteboards: "/whiteboards",
  mail: "/mail",
  tickets: "/tickets",
  hr: "/hr",
  payroll: "/payroll",
  admin: "/admin",
};

export const ModulesSection: FC = () => {
  const [data, setData] = useState<ModuleList | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [warnModuleId, setWarnModuleId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<"all" | "core" | "collab" | "ops">(
    "all",
  );
  const trpc = useTrpcClient();
  const router = useRouter();

  const load = useCallback(async () => {
    setLoadError(false);
    try {
      setData(await trpc.modules.list.query());
    } catch {
      setLoadError(true);
      toastError("Error", "Could not load modules");
    }
  }, [trpc]);

  useEffect(() => {
    void load();
  }, [load]);

  const setEnabled = async (module: ModuleRow, enabled: boolean) => {
    await trpc.modules.setEnabled.mutate({ moduleId: module.id, enabled });
  };

  const enabledDependentsOf = (moduleId: string) =>
    data?.modules.filter(
      (row) => row.enabled && row.dependsOn.includes(moduleId),
    ) ?? [];

  const handleToggle = async (module: ModuleRow, enabled: boolean) => {
    const dependents = !enabled ? enabledDependentsOf(module.id) : [];

    if (!enabled && dependents.length > 0) {
      setWarnModuleId(module.id);
      return;
    }

    setSavingId(module.id);

    try {
      await setEnabled(module, enabled);
      toastSuccess(`${module.name} turned ${enabled ? "on" : "off"}`);
      await load();
      router.refresh();
    } catch (error) {
      toastError(error, "Could not update module");
      await load();
    } finally {
      setSavingId(null);
    }
  };

  const turnOffWithDependents = async (target: ModuleRow) => {
    const dependents = enabledDependentsOf(target.id);

    if (!dependents.length) return;

    setSavingId(target.id);

    try {
      for (const dep of dependents) {
        await setEnabled(dep, false);
      }
      await setEnabled(target, false);
      toastSuccess(
        `${[...dependents.map((d) => d.name), target.name].join(" and ")} turned off`,
      );
      setWarnModuleId(null);
      await load();
      router.refresh();
    } catch (error) {
      toastError(error, "Could not turn them off");
      await load();
    } finally {
      setSavingId(null);
    }
  };

  if (loadError && !data) {
    return (
      <div className="flex flex-col gap-6">
        <SettingsHeader eyebrow="ACCESS" title="Modules" />
        <EmptyState
          title="Modules did not load"
          description="Check your connection and try again."
          action={<Button onClick={() => void load()}>Retry</Button>}
        />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex flex-col gap-6">
        <SettingsHeader eyebrow="ACCESS" title="Modules" />
        <div className="grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-40 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  const enabledCount = data.modules.filter((m) => m.enabled).length;
  const term = search.trim().toLowerCase();
  const visibleModules = data.modules.filter((m) => {
    if (category !== "all" && (CATEGORY_MAP[m.id] ?? "ops") !== category) {
      return false;
    }
    if (
      term &&
      !m.name.toLowerCase().includes(term) &&
      !m.description.toLowerCase().includes(term)
    ) {
      return false;
    }
    return true;
  });

  return (
    <div className="flex flex-col gap-6">
      <SettingsHeader
        eyebrow="ACCESS"
        title="Modules"
        description={`Turn modules on or off for everyone in your organization. Turning one off hides it but keeps its data, so you can turn it back on later.${data.canManage ? "" : " Only owners and admins can change modules."}`}
      />

      <div className="flex flex-wrap items-center gap-3">
        <span className="rounded-full border border-hairline bg-surface px-3 py-1 font-mono text-xs text-ink-2">
          {enabledCount} of {data.modules.length} active
        </span>
        <div className="flex flex-wrap gap-1">
          {(
            [
              ["all", "All"],
              ["core", "Core"],
              ["collab", "Collaboration"],
              ["ops", "Operations & People"],
            ] as const
          ).map(([id, label]) => (
            <Button
              key={id}
              type="button"
              variant="custom"
              onClick={() => setCategory(id)}
              className={cn(
                "rounded-full px-3 py-1 text-xs transition-colors",
                category === id
                  ? "bg-ink font-medium text-ink-inverse"
                  : "text-ink-2 hover:bg-hover hover:text-ink",
              )}
            >
              {label}
            </Button>
          ))}
        </div>
        <div className="relative min-w-[200px] flex-1 sm:max-w-xs sm:flex-initial sm:ml-auto">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-ink-3" />
          <Input
            aria-label="Filter modules"
            placeholder="Filter modules..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-8 pl-8 text-xs"
          />
        </div>
      </div>

      <div className="grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {visibleModules.map((module) => {
          const Icon = getModuleIcon(module.icon);
          const isSaving = savingId === module.id;
          const dependents = enabledDependentsOf(module.id);
          const showWarn = warnModuleId === module.id && dependents.length > 0;
          const askFirst = dependents.length > 0;
          const openHref = MODULE_HREF[module.id];

          return (
            <div key={module.id} className="contents">
              <section
                className={cn(
                  "tile overflow-hidden transition-all hover:border-hairline-strong",
                  !module.enabled && !module.core && "opacity-80",
                )}
              >
                <header
                  className={cn(
                    "flex items-center gap-2.5 px-4 py-3.5",
                    tints[module.id] ?? "bg-tint-tasks",
                  )}
                >
                  <TintChip className="size-7 rounded-md">
                    <Icon aria-hidden="true" />
                  </TintChip>
                  <h2 className="text-base font-semibold">{module.name}</h2>
                  {module.enabled && !module.core ? (
                    <span className="rounded-full bg-tint-chip px-2 py-0.5 font-mono text-[11px]">
                      ● Live
                    </span>
                  ) : null}
                  <span className="flex-1" />
                  {module.core ? (
                    <span className="font-mono text-[11px] text-ink-2">
                      Always on
                    </span>
                  ) : (
                    <Switch
                      aria-label={`${module.name} module`}
                      checked={module.enabled}
                      disabled={
                        !data.canManage ||
                        (!module.canToggle && !askFirst) ||
                        isSaving
                      }
                      onCheckedChange={(checked) =>
                        void handleToggle(module, checked)
                      }
                    />
                  )}
                </header>
                <div className="flex flex-col gap-2.5 px-[18px] pt-3.5 pb-[18px]">
                  <p className="text-sm leading-5 text-ink-2">
                    {module.description}
                  </p>
                  <div className="flex items-center justify-between gap-2">
                    <p className="flex items-center gap-2 font-mono text-xs text-ink-2">
                      <LinkIcon className="size-3.5" aria-hidden="true" />
                      {dependencyLine[module.id] ?? "Works alone"}
                    </p>
                    {module.enabled && openHref ? (
                      <Link
                        href={openHref}
                        className="inline-flex items-center gap-1 text-xs font-medium text-signal hover:underline"
                      >
                        Open
                        <ArrowRightIcon className="size-3" aria-hidden="true" />
                      </Link>
                    ) : null}
                  </div>
                  {!module.core && module.reason && !askFirst ? (
                    <p className="rounded-sm bg-sunken px-2.5 py-1.5 text-xs text-ink-2">
                      {module.reason}
                    </p>
                  ) : null}
                </div>
              </section>

              {showWarn ? (
                <div
                  role="alert"
                  className="flex gap-3 rounded-xl border border-warning/50 bg-warning-subtle/60 p-3.5 sm:col-span-2 xl:col-span-3"
                >
                  <span
                    aria-hidden="true"
                    className="flex size-[22px] flex-none items-center justify-center rounded-full border-[1.5px] border-warning font-mono text-xs font-semibold text-warning-text"
                  >
                    !
                  </span>
                  <div className="flex flex-col gap-3">
                    <p className="text-sm leading-5">
                      <strong className="font-semibold">
                        {dependents.map((d) => d.name).join(", ")} need
                        {dependents.length === 1 ? "s" : ""} {module.name}.
                      </strong>{" "}
                      <span className="text-ink-2">
                        Turn off {dependents.map((d) => d.name).join(", ")}{" "}
                        first, or keep {module.name} on.
                      </span>
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setWarnModuleId(null)}
                      >
                        Keep {module.name} on
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        loading={isSaving}
                        onClick={() => void turnOffWithDependents(module)}
                      >
                        Turn off all
                      </Button>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      <PlannedModules />
    </div>
  );
};
