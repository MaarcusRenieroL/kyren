"use client";

import { type ChangeEvent, type DragEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeftIcon, DownloadIcon, UploadIcon } from "lucide-react";

import { useTrpcClient } from "@kyren/api/react";
import { PageHeader } from "@kyren/ui/components/page-header";
import { Button } from "@kyren/ui/shadcn/button";
import { Input } from "@kyren/ui/shadcn/input";
import { toastError, toastSuccess } from "@kyren/ui/index";

import { messageOf } from "../tickets/labels";
import { HrTabs } from "./hr-tabs";
import {
  type ParsedPeopleCsv,
  parsePeopleCsv,
  SAMPLE_PEOPLE_CSV,
} from "./import-rows";

export function ImportPeople() {
  const router = useRouter();
  const trpc = useTrpcClient();
  const [fileName, setFileName] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ParsedPeopleCsv | null>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    created: number;
    skipped: number;
  } | null>(null);

  async function readFile(file: File) {
    setError(null);
    setResult(null);
    try {
      const text = await file.text();
      setFileName(file.name);
      setParsed(parsePeopleCsv(text));
    } catch {
      setError("Couldn't read that file. Please try another CSV.");
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) void readFile(file);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) void readFile(file);
  }

  function downloadSample() {
    const blob = new Blob([SAMPLE_PEOPLE_CSV], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "people-template.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function handleImport() {
    if (!parsed || parsed.rows.length === 0 || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await trpc.hr.importEmployees.mutate({ rows: parsed.rows });
      setResult(res);
      toastSuccess(`Imported ${res.created} people.`);
      router.push("/hr");
    } catch (caught) {
      const msg = messageOf(caught) ?? "Couldn't import people.";
      setError(msg);
      toastError(msg);
    } finally {
      setBusy(false);
    }
  }

  const extraWarnings =
    parsed && parsed.totalWarnings > parsed.warnings.length
      ? parsed.totalWarnings - parsed.warnings.length
      : 0;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Import people"
        description="Upload a CSV exported from your HR or payroll system."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={downloadSample}
            >
              <DownloadIcon className="h-4 w-4" />
              Download sample CSV
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link href="/hr">
                <ArrowLeftIcon className="h-4 w-4" />
                Back to directory
              </Link>
            </Button>
          </div>
        }
      />

      <HrTabs />

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed p-8 text-center transition-colors ${
          dragging
            ? "border-primary bg-sunken/70"
            : "border-hairline bg-surface"
        }`}
      >
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-sunken text-ink-muted">
          <UploadIcon className="h-5 w-5" />
        </div>
        <div>
          <p className="text-sm font-medium text-ink">
            Drop a CSV file here, or choose one from your computer
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            Supports name, email, job_title, department, location, start_date.
          </p>
        </div>
        <Input
          aria-label="CSV file"
          type="file"
          accept=".csv,text/csv"
          onChange={handleFileChange}
          className="max-w-xs cursor-pointer"
        />
      </div>

      {error ? (
        <p role="alert" className="text-xs font-medium text-danger">
          {error}
        </p>
      ) : null}

      {parsed ? (
        <div className="flex flex-col gap-4 rounded-xl border border-hairline bg-surface p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-medium text-ink">
              {fileName}: {parsed.rows.length} people ready.
            </p>
            <Button
              type="button"
              size="sm"
              disabled={busy || parsed.rows.length === 0}
              onClick={() => void handleImport()}
            >
              {busy ? "Importing..." : "Import people"}
            </Button>
          </div>

          {parsed.error ? (
            <p role="alert" className="text-xs font-medium text-danger">
              {parsed.error}
            </p>
          ) : null}

          {parsed.warnings.length > 0 ? (
            <div className="rounded-lg border border-warning/30 bg-warning-subtle p-3 text-xs text-warning-text">
              <ul className="list-disc space-y-1 pl-4">
                {parsed.warnings.map((warning, i) => (
                  <li key={i}>{warning}</li>
                ))}
              </ul>
              {extraWarnings > 0 ? (
                <p className="mt-1.5 font-medium">
                  and {extraWarnings} more warnings
                </p>
              ) : null}
            </div>
          ) : null}

          {parsed.rows.length > 0 ? (
            <div className="overflow-x-auto rounded-lg border border-hairline">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-hairline bg-sunken text-ink-muted">
                  <tr>
                    <th className="px-3 py-2 font-medium">Name</th>
                    <th className="px-3 py-2 font-medium">Email</th>
                    <th className="px-3 py-2 font-medium">Job title</th>
                    <th className="px-3 py-2 font-medium">Department</th>
                    <th className="px-3 py-2 font-medium">Location</th>
                    <th className="px-3 py-2 font-medium">Start date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {parsed.rows.slice(0, 10).map((row, idx) => (
                    <tr key={idx}>
                      <td className="px-3 py-2 font-medium text-ink">
                        {row.name}
                      </td>
                      <td className="px-3 py-2 text-ink-muted">
                        {row.email ?? "—"}
                      </td>
                      <td className="px-3 py-2 text-ink-muted">
                        {row.jobTitle || "—"}
                      </td>
                      <td className="px-3 py-2 text-ink-muted">
                        {row.department ?? "—"}
                      </td>
                      <td className="px-3 py-2 text-ink-muted">
                        {row.location ?? "—"}
                      </td>
                      <td className="px-3 py-2 text-ink-muted">
                        {row.startDate ?? "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          {result ? (
            <p className="text-xs font-medium text-success-text">
              Imported {result.created} people
              {result.skipped > 0 ? ` (${result.skipped} skipped)` : ""}.
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
