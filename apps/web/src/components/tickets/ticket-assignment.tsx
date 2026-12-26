"use client";

import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from "@kyren/ui/shadcn/collapsible";
import { FieldSet, FieldLegend } from "@kyren/ui/shadcn/field";
import { Label } from "@kyren/ui/shadcn/label";
import { Checkbox } from "@kyren/ui/shadcn/checkbox";
import { RadioGroup, RadioGroupItem } from "@kyren/ui/shadcn/radio-group";
import { useCallback, useEffect, useState } from "react";
import { UsersIcon } from "lucide-react";

import { useTrpcClient } from "@kyren/api/react";
import { toastError, toastSuccess } from "@kyren/ui/index";
import { Button } from "@kyren/ui/shadcn/button";
import { EmbeddedCardHeader, SetupCardTrigger } from "./ticket-visuals";

type Person = { id: string; name: string; awayUntil: string | null };
type Mode = "round_robin" | "least_open";

/** Who new tickets from email and forms go to: in turn, or the least busy. */
export function TicketAssignment({
  embedded = false,
}: { embedded?: boolean } = {}) {
  const trpc = useTrpcClient();
  const [people, setPeople] = useState<Person[]>([]);
  const [enabled, setEnabled] = useState(false);
  const [chosen, setChosen] = useState<string[]>([]);
  const [mode, setMode] = useState<Mode>("round_robin");
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      const [rule, everyone] = await Promise.all([
        trpc.tickets.assignmentRule.query(),
        trpc.tickets.assignees.query(),
      ]);

      setEnabled(rule.enabled);
      setMode(rule.mode);
      // Someone who has left can't be seen here, so they can't stay ticked.
      setChosen(
        rule.memberIds.filter((id) =>
          everyone.some((person) => person.id === id),
        ),
      );
      setPeople(everyone);
      setLoaded(true);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [trpc]);

  useEffect(() => {
    void load();
  }, [load]);

  async function save(next: { enabled: boolean; memberIds: string[] }) {
    setBusy(true);

    try {
      const saved = await trpc.tickets.setAssignmentRule.mutate({
        ...next,
        mode,
      });

      setEnabled(saved.enabled);
      setChosen(saved.memberIds);
      setMode(saved.mode);
      toastSuccess("Saved");
    } catch (error) {
      toastError(error, "Could not change automatic assignment.");
    } finally {
      setBusy(false);
    }
  }

  const toggle = (id: string) =>
    setChosen((current) =>
      current.includes(id)
        ? current.filter((value) => value !== id)
        : [...current, id],
    );

  const content = (
    <>
      <p className="text-sm text-ink-2">
        New tickets from email and forms go to the people below. Anyone away
        today is skipped. Tickets your team creates by hand keep the assignee
        you pick.
      </p>
      {failed ? (
        <p role="alert" className="mt-2 text-sm text-danger">
          The assignment settings did not load.{" "}
          <Button
            variant="custom"
            type="button"
            className="underline"
            onClick={() => void load()}
          >
            Retry
          </Button>
        </p>
      ) : null}
      <FieldSet
        className="mt-4 flex flex-row flex-wrap gap-2"
        disabled={!loaded || busy}
      >
        <FieldLegend className="sr-only">People who take turns</FieldLegend>
        {people.map((person) => (
          <Label
            key={person.id}
            className="flex cursor-pointer items-center gap-2 rounded-lg border border-hairline bg-sunken/30 px-3 py-2 text-sm transition-colors hover:bg-sunken/60"
          >
            <Checkbox
              checked={chosen.includes(person.id)}
              onCheckedChange={() => toggle(person.id)}
            />
            {person.name}
            {person.awayUntil !== null ? (
              <span className="text-xs text-ink-3">(away)</span>
            ) : null}
          </Label>
        ))}
      </FieldSet>
      <FieldSet
        className="mt-4 flex flex-col gap-2 text-sm"
        disabled={!loaded || busy}
      >
        <FieldLegend
          className="mb-1 text-xs font-medium text-ink-2"
          id="assignment-mode-label"
        >
          Who gets the next ticket
        </FieldLegend>
        <RadioGroup
          aria-labelledby="assignment-mode-label"
          name="assignment-mode"
          disabled={!loaded || busy}
          value={mode}
          onValueChange={(value) => {
            if (value === "round_robin" || value === "least_open")
              setMode(value);
          }}
          className="flex flex-wrap gap-2"
        >
          <Label className="flex cursor-pointer items-center gap-2 rounded-lg border border-hairline bg-sunken/30 px-3 py-2 transition-colors hover:bg-sunken/60">
            <RadioGroupItem value="round_robin" aria-label="Take turns" />
            Take turns
          </Label>
          <Label className="flex cursor-pointer items-center gap-2 rounded-lg border border-hairline bg-sunken/30 px-3 py-2 transition-colors hover:bg-sunken/60">
            <RadioGroupItem
              value="least_open"
              aria-label="Whoever has the fewest open tickets"
            />
            Whoever has the fewest open tickets
          </Label>
        </RadioGroup>
      </FieldSet>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="outline"
          disabled={busy || !loaded || !chosen.length}
          onClick={() => void save({ enabled: true, memberIds: chosen })}
        >
          {enabled ? "Save rotation" : "Turn on"}
        </Button>
        {enabled ? (
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => void save({ enabled: false, memberIds: chosen })}
          >
            Turn off
          </Button>
        ) : null}
      </div>
    </>
  );

  if (embedded) {
    return (
      <section
        role="group"
        className="rounded-xl border border-hairline bg-surface p-6"
      >
        <EmbeddedCardHeader
          icon={UsersIcon}
          title={`Automatic assignment ${enabled ? "· on" : "· off"}`}
          description="Route new email and form requests to available teammates"
        />
        <div className="mt-4">{content}</div>
      </section>
    );
  }

  return (
    <div
      role="group"
      className="rounded-xl border border-hairline bg-surface p-4"
    >
      <Collapsible>
        <CollapsibleTrigger className="group flex w-full cursor-pointer items-center gap-3 rounded-xl text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <SetupCardTrigger
            icon={UsersIcon}
            title={`Automatic assignment ${enabled ? "· on" : "· off"}`}
            description="Route new email and form requests to available teammates"
          />
        </CollapsibleTrigger>
        <CollapsibleContent
          forceMount
          className="mt-4 border-t border-hairline pt-4 data-[state=closed]:hidden"
        >
          {content}
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}
