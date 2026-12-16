"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BlocksIcon, CheckIcon, LockIcon } from "lucide-react";

import { useTrpcClient } from "@kyren/api/react";
import { Badge } from "@kyren/ui/shadcn/badge";
import { Button } from "@kyren/ui/shadcn/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@kyren/ui/shadcn/dialog";
import { cn } from "@kyren/ui/lib/utils";
import { toastError, toastSuccess } from "@kyren/ui/lib/toast";

type CatalogModule = {
  id: string;
  name: string;
  description: string;
  core: boolean;
  enabled: boolean;
  canToggle: boolean;
  reason: string | null;
};

type ModulesCatalogDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function ModulesCatalogDialog({
  open,
  onOpenChange,
}: ModulesCatalogDialogProps) {
  const trpc = useTrpcClient();
  const router = useRouter();
  const [modules, setModules] = useState<CatalogModule[] | null>(null);
  const [canManage, setCanManage] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await trpc.modules.list.query();

      setCanManage(data.canManage);
      setModules(data.modules);
    } catch (error) {
      toastError(error, "Could not load modules");
    }
  }, [trpc]);

  useEffect(() => {
    if (open) {
      void load();
    }
  }, [open, load]);

  const toggle = async (mod: CatalogModule) => {
    if (!canManage || !mod.canToggle || busyId) return;

    setBusyId(mod.id);
    try {
      await trpc.modules.setEnabled.mutate({
        moduleId: mod.id,
        enabled: !mod.enabled,
      });
      setModules((prev) =>
        prev
          ? prev.map((item) =>
              item.id === mod.id ? { ...item, enabled: !mod.enabled } : item,
            )
          : prev,
      );
      toastSuccess(
        !mod.enabled ? `${mod.name} enabled` : `${mod.name} disabled`,
      );
      router.refresh();
    } catch (error) {
      toastError(error, `Could not update ${mod.name}`);
    } finally {
      setBusyId(null);
    }
  };

  const optionalModules = (modules ?? []).filter((item) => !item.core);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85dvh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BlocksIcon className="size-4 text-signal" />
            Workspace Modules
          </DialogTitle>
          <DialogDescription>
            Start lean with your core workspace and turn on additional apps
            whenever your team needs them.
          </DialogDescription>
        </DialogHeader>

        {!modules ? (
          <div className="grid gap-2.5 sm:grid-cols-2">
            {Array.from({ length: 6 }).map((_, index) => (
              <div
                key={index}
                className="h-24 animate-pulse rounded-lg border border-hairline bg-surface-2"
              />
            ))}
          </div>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2">
            {optionalModules.map((mod) => (
              <div
                key={mod.id}
                className={cn(
                  "flex flex-col justify-between gap-3 rounded-lg border p-3.5 transition-colors",
                  mod.enabled
                    ? "border-signal/30 bg-surface-2"
                    : "border-hairline bg-surface",
                )}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-ink">
                      {mod.name}
                    </span>
                    <Badge
                      variant={mod.enabled ? "default" : "secondary"}
                      className="text-[11px]"
                    >
                      {mod.enabled ? "Active" : "Off"}
                    </Badge>
                  </div>
                  <p className="text-xs leading-relaxed text-ink-3">
                    {mod.description}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  {!canManage ? (
                    <span className="inline-flex items-center gap-1 text-[11px] text-ink-3">
                      <LockIcon className="size-3" />
                      Ask an admin to enable
                    </span>
                  ) : (
                    <Button
                      size="sm"
                      variant={mod.enabled ? "outline" : "default"}
                      disabled={!mod.canToggle || busyId === mod.id}
                      onClick={() => void toggle(mod)}
                      className="h-7 text-xs"
                    >
                      {busyId === mod.id ? (
                        "Updating..."
                      ) : mod.enabled ? (
                        <>
                          <CheckIcon className="mr-1 size-3" />
                          Enabled
                        </>
                      ) : (
                        "Enable"
                      )}
                    </Button>
                  )}
                  {mod.reason && canManage ? (
                    <span className="text-[11px] text-ink-3">{mod.reason}</span>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
