"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { useTrpcClient } from "@kyren/api/react";
import { authClient } from "@kyren/auth/client";
import { toastError } from "@kyren/ui/lib/toast";
import { slugify } from "@kyren/utils";
import {
  CreateOrganizationFormValues,
  createOrganizationSchema,
} from "~/src/features/auth/lib/zod-schema";
import { paths } from "~/src/lib/paths";
import { trpcResult } from "~/src/lib/trpc-result";
import { CreateOrgActions } from "./components/create-org-actions";
import { CreateOrgHeader } from "./components/create-org-stepper";
import {
  emailError,
  type Invite,
  type ModuleRow,
} from "./components/create-org-types";
import { StepModules } from "./components/step-modules";
import { StepTeammates } from "./components/step-teammates";
import { StepWorkspace } from "./components/step-workspace";

export default function CreateOrganizationPage() {
  const router = useRouter();
  const trpc = useTrpcClient();
  const [email, setEmail] = useState("");

  useEffect(() => {
    void authClient.getSession().then(({ data }) => {
      setEmail(data?.user.email ?? "");
    });
  }, []);

  const [step, setStep] = useState(1);
  const [created, setCreated] = useState(false);
  const [slugEdited, setSlugEdited] = useState(false);
  const [checkedSlug, setCheckedSlug] = useState("");
  const [slugAvailable, setSlugAvailable] = useState<boolean | null>(null);
  const [checkingSlug, setCheckingSlug] = useState(false);

  const [invites, setInvites] = useState<Invite[]>([
    { id: 1, email: "", role: "member" },
    { id: 2, email: "", role: "member" },
  ]);
  const [nextId, setNextId] = useState(3);
  const [pasting, setPasting] = useState(false);
  const [pasted, setPasted] = useState("");
  const [sending, setSending] = useState(false);

  const [modules, setModules] = useState<ModuleRow[] | null>(null);
  const [want, setWant] = useState<Record<string, boolean>>({});
  const [finishing, setFinishing] = useState(false);

  const {
    handleSubmit,
    control,
    setValue,
    formState: { isSubmitting },
  } = useForm<CreateOrganizationFormValues>({
    resolver: zodResolver(createOrganizationSchema),
    defaultValues: { name: "", slug: "" },
    mode: "onTouched",
  });

  const name = useWatch({ control, name: "name" }) ?? "";
  const slug = useWatch({ control, name: "slug" }) ?? "";
  const workspaceSlug = slugEdited ? slug : slugify(name);
  const visibleSlugAvailability =
    workspaceSlug && checkedSlug === workspaceSlug ? slugAvailable : null;

  useEffect(() => {
    if (!workspaceSlug || created) return;

    let cancelled = false;
    const timer = setTimeout(async () => {
      setCheckingSlug(true);
      try {
        const { error } = await authClient.organization.checkSlug({
          slug: workspaceSlug,
        });
        if (cancelled) return;
        setCheckedSlug(workspaceSlug);
        setSlugAvailable(!error);
      } finally {
        if (!cancelled) setCheckingSlug(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [workspaceSlug, created]);

  useEffect(() => {
    if (step !== 3 || modules) return;

    void trpc.modules.list
      .query()
      .then((data) => {
        const rows = (data.modules as ModuleRow[]).filter((row) => !row.core);
        setModules(rows);
        setWant(Object.fromEntries(rows.map((row) => [row.id, row.enabled])));
      })
      .catch(() => {
        toastError("Error", "Could not load modules");
        setModules([]);
      });
  }, [step, modules, trpc]);

  const createWorkspace = async (values: CreateOrganizationFormValues) => {
    if (created) {
      setStep(2);
      return;
    }
    if (!visibleSlugAvailability) return;

    const { data: organization, error } = await authClient.organization.create({
      name: values.name,
      slug: slugify(values.slug),
    });

    if (error) {
      toastError(error, "Could not create organization");
      return;
    }

    const { error: setActiveError } = await authClient.organization.setActive({
      organizationId: organization.id,
    });

    if (setActiveError) {
      toastError(setActiveError, "Could not open the new organization");
      return;
    }

    setCreated(true);
    setStep(2);
  };

  const filled = invites.filter((row) => row.email.trim());
  const valid = filled.filter((row) => !emailError(row.email));

  const sendInvites = async () => {
    const withErrors = invites.map((row) => ({
      ...row,
      error: emailError(row.email),
    }));
    setInvites(withErrors);
    if (withErrors.some((row) => row.error)) return;

    const toSend = withErrors.filter((row) => row.email.trim());
    if (toSend.length === 0) {
      setStep(3);
      return;
    }

    setSending(true);
    const failed: Invite[] = [];

    for (const row of toSend) {
      const { error } = await trpcResult(
        trpc.invitation.invite.mutate({
          email: row.email.trim().toLowerCase(),
          role: row.role,
        }),
      );
      if (error) failed.push({ ...row, error: error.message });
    }

    setSending(false);
    if (failed.length > 0) {
      setInvites(failed);
      return;
    }
    setStep(3);
  };

  const toggleModule = (row: ModuleRow, on: boolean) =>
    setWant((current) => {
      const next = { ...current, [row.id]: on };
      if (row.id === "tasks" && on) next.projects = true;
      return next;
    });

  const finish = async () => {
    if (!modules) return;
    setFinishing(true);

    const changes = modules.filter((row) => want[row.id] !== row.enabled);
    const order = (row: ModuleRow) =>
      want[row.id]
        ? row.id === "projects"
          ? 0
          : 1
        : row.id === "tasks"
          ? 0
          : 1;

    for (const row of changes.sort((a, b) => order(a) - order(b))) {
      const { error } = await trpcResult(
        trpc.modules.setEnabled.mutate({
          moduleId: row.id,
          enabled: want[row.id] ?? row.enabled,
        }),
      );
      if (error) {
        toastError(error.statusText, error.message);
        setFinishing(false);
        return;
      }
    }

    router.replace(paths.dashboard());
    router.refresh();
  };

  const eyebrow = `STEP ${step} OF 3`;
  const title = [
    "Name your workspace",
    "Invite your teammates",
    "Choose your modules",
  ][step - 1];
  const description = [
    "This is where your team keeps its projects, tasks and docs.",
    "They’ll get an email with a link to join. You can invite more people later.",
    "Start with what you need today. Everything is linked, so turning one on later fills in the gaps.",
  ][step - 1];

  return (
    <>
      <CreateOrgHeader step={step} email={email} />

      <main className="mx-auto grid w-full max-w-6xl flex-1 lg:grid-cols-2">
        <div className="flex flex-col justify-center px-5 py-10 sm:px-10 sm:py-14">
          <div className="mx-auto flex w-full max-w-[520px] flex-col gap-6">
            <div className="flex flex-col gap-2">
              <p className="eyebrow">{eyebrow}</p>
              <h1 className="font-display text-[1.75rem] leading-8 sm:text-[2rem] sm:leading-9">
                {title}
              </h1>
              <p className="max-w-[500px] text-[15px] leading-[22px] text-ink-2">
                {description}
              </p>
            </div>

            {step === 1 ? (
              <StepWorkspace
                control={control}
                setValue={setValue}
                created={created}
                slugEdited={slugEdited}
                setSlugEdited={setSlugEdited}
                workspaceSlug={workspaceSlug}
                visibleSlugAvailability={visibleSlugAvailability}
                onSubmit={handleSubmit(createWorkspace)}
              />
            ) : null}

            {step === 2 ? (
              <StepTeammates
                invites={invites}
                setInvites={setInvites}
                nextId={nextId}
                setNextId={setNextId}
                pasting={pasting}
                setPasting={setPasting}
                pasted={pasted}
                setPasted={setPasted}
              />
            ) : null}

            {step === 3 ? (
              <StepModules
                modules={modules}
                want={want}
                onToggle={toggleModule}
              />
            ) : null}

            <CreateOrgActions
              step={step}
              setStep={setStep}
              isSubmitting={isSubmitting}
              checkingSlug={checkingSlug}
              created={created}
              workspaceSlug={workspaceSlug}
              visibleSlugAvailability={visibleSlugAvailability}
              sending={sending}
              validInvitesCount={valid.length}
              onSendInvites={sendInvites}
              finishing={finishing}
              modulesLoaded={modules !== null}
              onFinish={finish}
            />
          </div>
        </div>

        {/* Live Workspace Preview */}
        <aside
          aria-label="Live workspace preview"
          className="hidden border-l border-hairline bg-surface-2/40 p-10 lg:flex lg:flex-col lg:justify-center"
        >
          <div className="overflow-hidden rounded-xl border border-hairline bg-canvas shadow-sm">
            <div className="flex items-center justify-between border-b border-hairline bg-surface px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="flex size-6 items-center justify-center rounded-md bg-signal text-xs font-semibold text-ink-inverse">
                  {(name.trim()[0] ?? "K").toUpperCase()}
                </span>
                <div>
                  <div className="text-xs font-semibold text-ink">
                    {name.trim() || "Your Workspace"}
                  </div>
                  <div className="font-mono text-[10px] text-ink-3">
                    kyren.app/{workspaceSlug || "workspace"}
                  </div>
                </div>
              </div>
              <span className="rounded-full border border-hairline px-2 py-0.5 font-mono text-[10px] text-ink-3">
                Preview
              </span>
            </div>

            <div className="grid min-h-[300px] grid-cols-[150px_1fr]">
              <div className="border-r border-hairline bg-surface p-3">
                <div className="mb-2 font-mono text-[10px] uppercase tracking-wider text-ink-3">
                  Modules
                </div>
                <ul className="space-y-1 text-xs">
                  {["Dashboard", "Projects", "Tasks", "Docs", "Chat"].map(
                    (label) => (
                      <li
                        key={label}
                        className="rounded px-2 py-1 font-medium text-ink"
                      >
                        {label}
                      </li>
                    ),
                  )}
                  {(modules ?? [])
                    .filter((m) => want[m.id])
                    .map((m) => (
                      <li
                        key={m.id}
                        className="rounded bg-signal/10 px-2 py-1 text-signal"
                      >
                        {m.name}
                      </li>
                    ))}
                </ul>
              </div>
              <div className="p-4">
                <div className="text-xs font-medium text-ink">
                  Ready for {name.trim() || "your team"}
                </div>
                <p className="mt-1 text-xs text-ink-3">
                  {valid.length > 0
                    ? `${valid.length} teammate invite${valid.length === 1 ? "" : "s"} queued`
                    : "Invite teammates or start solo"}
                </p>
                <div className="mt-4 space-y-2">
                  <div className="h-8 rounded-md border border-hairline bg-surface-2" />
                  <div className="h-8 rounded-md border border-hairline bg-surface-2" />
                  <div className="h-8 rounded-md border border-hairline bg-surface-2" />
                </div>
              </div>
            </div>
          </div>
        </aside>
      </main>
    </>
  );
}
