"use client";

import { Button } from "@kyren/ui/shadcn/button";
import { Input } from "@kyren/ui/shadcn/input";
import { useMemo, useState } from "react";
import { MailIcon, XIcon } from "lucide-react";
import { Label } from "@kyren/ui/shadcn/label";
import type { Person } from "./types";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function Recipients({
  label,
  value,
  externalValue = [],
  people,
  onChange,
  onExternalChange,
}: {
  label: string;
  value: string[];
  externalValue?: string[];
  people: Person[];
  onChange: (next: string[]) => void;
  onExternalChange?: (next: string[]) => void;
}) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const listboxId = `mail-${label}-listbox`;
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return people
      .filter(
        (person) =>
          !value.includes(person.id) &&
          (person.name.toLowerCase().includes(q) ||
            person.email.toLowerCase().includes(q)),
      )
      .slice(0, 6);
  }, [people, query, value]);

  const trimmedEmail = query.trim().toLowerCase();
  const canAddExternal =
    Boolean(onExternalChange) &&
    EMAIL_RE.test(trimmedEmail) &&
    !externalValue.includes(trimmedEmail);

  const safeIndex = matches.length
    ? Math.min(activeIndex, matches.length - 1)
    : 0;

  const add = (id: string) => {
    onChange([...value, id]);
    setQuery("");
    setActiveIndex(0);
  };

  const addExternal = (email: string) => {
    if (!onExternalChange || externalValue.includes(email)) return;
    onExternalChange([...externalValue, email]);
    setQuery("");
    setActiveIndex(0);
  };

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={`mail-${label}`}>{label}</Label>
      <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-hairline px-2 py-1.5">
        {value.map((id) => {
          const person = people.find((item) => item.id === id);
          return (
            <span
              key={id}
              className="flex items-center gap-1 rounded-full bg-sunken px-2 py-0.5 text-xs"
            >
              {person?.name ?? "Someone"}
              <Button
                variant="custom"
                type="button"
                aria-label={`Remove ${person?.name ?? "recipient"}`}
                onClick={() => onChange(value.filter((item) => item !== id))}
                className="rounded-full p-0.5 text-ink-3 hover:text-ink"
              >
                <XIcon className="size-3" aria-hidden />
              </Button>
            </span>
          );
        })}
        {externalValue.map((email) => (
          <span
            key={email}
            className="flex items-center gap-1 rounded-full border border-hairline bg-sunken px-2 py-0.5 text-xs"
          >
            <MailIcon className="size-3 text-ink-3" aria-hidden />
            {email}
            <Button
              variant="custom"
              type="button"
              aria-label={`Remove ${email}`}
              onClick={() =>
                onExternalChange?.(
                  externalValue.filter((item) => item !== email),
                )
              }
              className="rounded-full p-0.5 text-ink-3 hover:text-ink"
            >
              <XIcon className="size-3" aria-hidden />
            </Button>
          </span>
        ))}
        <Input
          appearance="native"
          id={`mail-${label}`}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={matches.length > 0}
          aria-controls={matches.length ? listboxId : undefined}
          aria-activedescendant={
            matches.length && matches[safeIndex]
              ? `${listboxId}-option-${matches[safeIndex].id}`
              : undefined
          }
          value={query}
          autoComplete="off"
          placeholder={
            value.length || externalValue.length
              ? ""
              : "Search people or type external email"
          }
          onChange={(event) => {
            setQuery(event.target.value);
            setActiveIndex(0);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" && matches.length) {
              event.preventDefault();
              setActiveIndex((index) => (index + 1) % matches.length);
            } else if (event.key === "ArrowUp" && matches.length) {
              event.preventDefault();
              setActiveIndex(
                (index) => (index - 1 + matches.length) % matches.length,
              );
            } else if (event.key === "Enter" && matches[safeIndex]) {
              event.preventDefault();
              add(matches[safeIndex].id);
            } else if (
              (event.key === "Enter" || event.key === ",") &&
              canAddExternal
            ) {
              event.preventDefault();
              addExternal(trimmedEmail);
            } else if (event.key === "Escape" && matches.length) {
              event.preventDefault();
              setQuery("");
              setActiveIndex(0);
            } else if (
              event.key === "Backspace" &&
              !query &&
              externalValue.length
            ) {
              onExternalChange?.(externalValue.slice(0, -1));
            } else if (event.key === "Backspace" && !query && value.length) {
              onChange(value.slice(0, -1));
            }
          }}
          className="min-w-32 flex-1 bg-transparent text-sm outline-none"
        />
      </div>
      {matches.length ? (
        <ul
          id={listboxId}
          role="listbox"
          aria-label={`${label} suggestions`}
          className="rounded-md border border-hairline bg-canvas p-1 shadow-sm"
        >
          {matches.map((person, index) => (
            <li key={person.id} role="presentation">
              <Button
                variant="custom"
                type="button"
                id={`${listboxId}-option-${person.id}`}
                role="option"
                aria-selected={index === safeIndex}
                onClick={() => add(person.id)}
                className={`flex w-full flex-col rounded px-2 py-1 text-left text-sm hover:bg-sunken ${index === safeIndex ? "bg-sunken" : ""}`}
              >
                <span>{person.name}</span>
                <span className="text-xs text-ink-3">{person.email}</span>
              </Button>
            </li>
          ))}
        </ul>
      ) : canAddExternal ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="self-start text-xs"
          onClick={() => addExternal(trimmedEmail)}
        >
          Add external recipient: {trimmedEmail}
        </Button>
      ) : null}
    </div>
  );
}
