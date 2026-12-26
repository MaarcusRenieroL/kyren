"use client";

import { Label } from "@kyren/ui/shadcn/label";
import { Input } from "@kyren/ui/shadcn/input";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeftIcon } from "lucide-react";

import { useTrpcClient } from "@kyren/api/react";
import { EmptyState } from "@kyren/ui/components/empty-state";
import { PageHeader } from "@kyren/ui/components/page-header";
import { ModuleTabs } from "~/src/components/shell/module-section-nav";
import { toastError, toastSuccess } from "@kyren/ui/index";
import { Button } from "@kyren/ui/shadcn/button";
import { NativeSelect } from "@kyren/ui/shadcn/native-select";

import { useAsyncData } from "~/src/lib/use-async-data";

import { dueFromDateInput } from "~/src/features/tasks/components/task-detail/task-detail-utils";

import { parseTaskCsv, type ParsedImport } from "./import-rows";

export function ImportTasks() {
  const trpc = useTrpcClient();
  const router = useRouter();
  const [projectId, setProjectId] = useState("");
  const [parsed, setParsed] = useState<ParsedImport | null>(null);
  const [fileName, setFileName] = useState("");
  const [busy, setBusy] = useState(false);
  const {
    data: projects,
    status,
    reload,
  } = useAsyncData(() => trpc.project.getProjectsByOrgId.query(), [trpc]);

  const MAX_CSV_BYTES = 5 * 1024 * 1024;

  async function readFile(file: File | undefined) {
    if (!file) {
      setFileName("");
      setParsed(null);
      return;
    }
    if (file.size > MAX_CSV_BYTES) {
      setFileName(file.name);
      setParsed({
        rows: [],
        warnings: [],
        error: "CSV file must be 5 MB or smaller.",
      });
      return;
    }
    setFileName(file.name);
    setParsed(parseTaskCsv(await file.text()));
  }

  async function submit() {
    if (!parsed || !projectId || parsed.error) return;
    setBusy(true);
    try {
      const { created } = await trpc.task.importTasks.mutate({
        projectId,
        // A due day ends at midnight where the importer is.
        rows: parsed.rows.map((row) => ({
          ...row,
          dueAt: row.dueAt
            ? dueFromDateInput(row.dueAt)?.toISOString()
            : undefined,
        })),
      });

      toastSuccess(`Imported ${created} task${created === 1 ? "" : "s"}`);
      router.push("/tasks");
    } catch (error) {
      toastError(
        "Could not import the tasks",
        error instanceof Error ? error.message : "Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (status === "error")
    return (
      <div className="p-6">
        <EmptyState
          title="Projects did not load"
          description="Check your connection and try again."
          action={<Button onClick={reload}>Retry</Button>}
        />
      </div>
    );

  const ready = Boolean(parsed && !parsed.error && projectId);

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-6">
      <PageHeader
        breadcrumbs={
          <Link
            href="/tasks"
            className="inline-flex items-center gap-1 text-sm text-ink-2 hover:underline"
          >
            <ArrowLeftIcon className="size-3.5" aria-hidden />
            Tasks
          </Link>
        }
        title="Import tasks"
        description="Upload a CSV with a Name column. Description, Status, Priority and Due date (YYYY-MM-DD) are optional."
      />

      <ModuleTabs />

      <div className="flex max-w-xl flex-col gap-4">
        <Label className="flex flex-col items-stretch gap-1.5 text-sm">
          <span className="text-ink-2">Project</span>
          {status === "loading" ? (
            <p className="text-sm text-ink-3">Loading projects…</p>
          ) : (projects ?? []).filter((p) => p.status !== "archived").length ===
            0 ? (
            <p className="text-sm text-ink-3">
              No active projects available for import.
            </p>
          ) : (
            <NativeSelect
              aria-label="Project"
              className="max-w-xs"
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
            >
              <option value="">Choose a project</option>
              {(projects ?? [])
                .filter((project) => project.status !== "archived")
                .map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
            </NativeSelect>
          )}
        </Label>

        <Label className="flex flex-col items-stretch gap-1.5 text-sm">
          <span className="text-ink-2">CSV file</span>
          <Input
            appearance="native"
            type="file"
            accept=".csv,text/csv"
            className="text-sm"
            onChange={(e) => void readFile(e.target.files?.[0])}
          />
        </Label>

        {parsed?.error ? (
          <p role="alert" className="text-sm text-danger-text">
            {parsed.error}
          </p>
        ) : parsed ? (
          <div role="status" className="flex flex-col gap-2 text-sm">
            <p className="text-ink">
              {fileName}: {parsed.rows.length} task
              {parsed.rows.length === 1 ? "" : "s"} ready.
            </p>
            <ul className="list-disc pl-5 text-ink-2">
              {parsed.rows.slice(0, 5).map((row, i) => (
                <li key={i}>{row.name}</li>
              ))}
              {parsed.rows.length > 5 ? (
                <li>and {parsed.rows.length - 5} more</li>
              ) : null}
            </ul>
            {parsed.warnings.length ? (
              <ul className="list-disc pl-5 text-xs text-warning-text">
                {parsed.warnings.slice(0, 8).map((warning, index) => (
                  <li key={`${warning}-${index}`}>{warning}</li>
                ))}
                {parsed.warnings.length > 8 ? (
                  <li>and {parsed.warnings.length - 8} more</li>
                ) : null}
              </ul>
            ) : null}
          </div>
        ) : null}

        <div>
          <Button disabled={!ready || busy} onClick={() => void submit()}>
            {busy ? "Importing…" : "Import tasks"}
          </Button>
        </div>
      </div>
    </div>
  );
}
