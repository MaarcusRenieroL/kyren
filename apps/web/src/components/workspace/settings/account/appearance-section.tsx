"use client";

import { Button } from "@kyren/ui/shadcn/button";
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { useTheme } from "next-themes";
import { EyeIcon, SunMoonIcon } from "lucide-react";
import { useDensity } from "@kyren/ui/components/appearance";
import { StatusGlyph } from "@kyren/ui/components/status-glyph";
import { TaskKey } from "@kyren/ui/components/task-key";
import { cn } from "@kyren/ui/lib/utils";
import { parseDensity, type Density } from "@kyren/ui/lib/theme-colors";

import { SettingsHeader, SettingsRow, SettingsTile } from "../settings-kit";

type ThemeChoice = "light" | "dark" | "system";

/**
 * A 96px miniature of the app in the theme it names. Each pane wears the
 * `.light` or `.dark` token scope, so it shows that theme whatever is active.
 */
function ThemePreview({ mode }: { mode: ThemeChoice }) {
  const pane = (dark: boolean) => (
    <div
      className={cn(
        dark ? "dark" : "light",
        "flex h-full flex-1 overflow-hidden bg-canvas",
      )}
    >
      <div className="flex w-7 flex-col gap-1.5 border-r border-hairline bg-surface/80 p-1.5">
        <span className="size-3 rounded-sm bg-signal" />
        <span className="h-1 w-full rounded-full bg-hairline-strong" />
        <span className="h-1 w-3/4 rounded-full bg-hairline" />
        <span className="h-1 w-full rounded-full bg-hairline" />
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-2">
        <div className="flex items-center justify-between">
          <span className="h-1.5 w-10 rounded-full bg-ink" />
          <span className="size-2 rounded-full bg-signal/60" />
        </div>
        {[0, 1, 2].map((row) => (
          <span
            key={row}
            className="flex h-3.5 items-center gap-1 rounded border border-hairline/50 bg-surface px-1.5"
          >
            <span
              className={cn(
                "size-1.5 rounded-full",
                row === 0 ? "bg-signal" : "bg-status-todo",
              )}
            />
            <span className="h-1 flex-1 rounded-full bg-hairline" />
          </span>
        ))}
      </div>
    </div>
  );

  return (
    <div
      aria-hidden="true"
      className="flex h-24 overflow-hidden rounded-lg border border-hairline"
    >
      {mode === "system" ? (
        <>
          {pane(false)}
          {pane(true)}
        </>
      ) : (
        pane(mode === "dark")
      )}
    </div>
  );
}

function ChoiceCard({
  selected,
  tabIndex,
  label,
  description,
  onSelect,
  onKeyDown,
  children,
}: {
  selected: boolean;
  tabIndex: number;
  label: string;
  description?: string;
  onSelect: () => void;
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
  children: ReactNode;
}) {
  return (
    <Button
      variant="custom"
      type="button"
      role="radio"
      tabIndex={tabIndex}
      aria-checked={selected}
      onClick={onSelect}
      onKeyDown={onKeyDown}
      className={cn(
        "flex flex-col gap-2.5 rounded-xl border bg-surface p-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring",
        selected
          ? "border-[1.5px] border-signal ring-4 ring-signal/20"
          : "border-hairline hover:border-hairline-strong",
      )}
    >
      {children}
      <span className="flex items-center gap-2">
        <span
          aria-hidden="true"
          className={cn(
            "size-4 shrink-0 rounded-full border",
            selected ? "border-[5px] border-signal" : "border-hairline-strong",
          )}
        />
        <span className="flex flex-col">
          <span className="text-sm font-medium">{label}</span>
          {description ? (
            <span className="text-xs text-ink-3">{description}</span>
          ) : null}
        </span>
      </span>
    </Button>
  );
}

function DensityPreview({ density }: { density: Density }) {
  const rows = density === "comfortable" ? 3 : 5;
  const height = density === "comfortable" ? "h-[30px]" : "h-5";

  return (
    <div
      aria-hidden="true"
      className="flex h-24 flex-col overflow-hidden rounded-lg border border-hairline bg-canvas"
    >
      {Array.from({ length: rows }).map((_, index) => (
        <span
          key={index}
          className={cn(
            "flex shrink-0 items-center gap-1.5 border-b border-hairline px-2 last:border-b-0",
            height,
          )}
        >
          <span className="size-2 rounded-full bg-status-todo" />
          <span className="h-1 flex-1 rounded-full bg-hairline-strong/60" />
        </span>
      ))}
    </div>
  );
}

export function AppearanceSection() {
  const { theme, setTheme } = useTheme();
  const [density, setDensity] = useDensity();
  const [mounted, setMounted] = useState(false);
  const themeGroupRef = useRef<HTMLDivElement>(null);
  const densityGroupRef = useRef<HTMLDivElement>(null);

  useEffect(() => setMounted(true), []);

  const currentTheme = (
    mounted ? (theme ?? "system") : "system"
  ) as ThemeChoice;

  const themeOptions = [
    ["light", "Light"],
    ["dark", "Dark"],
    ["system", "Match system"],
  ] as const;

  const densityOptions = [
    ["comfortable", "Comfortable", "Roomy rows, 44px and up"],
    ["compact", "Compact", "Fits more on screen, 32px rows"],
  ] as const;

  function handleRadioKeyDown<T extends string>(
    event: KeyboardEvent<HTMLButtonElement>,
    options: readonly T[],
    current: T,
    onSelect: (next: T) => void,
    groupEl: HTMLDivElement | null,
  ) {
    let delta = 0;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") delta = 1;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") delta = -1;
    else return;

    event.preventDefault();
    const index = options.indexOf(current);
    const nextIndex = (index + delta + options.length) % options.length;
    onSelect(options[nextIndex]!);
    groupEl
      ?.querySelectorAll<HTMLButtonElement>('[role="radio"]')
      [nextIndex]?.focus();
  }

  return (
    <div className="flex flex-col gap-6">
      <SettingsHeader
        eyebrow="ACCOUNT"
        title="Appearance"
        description="Changes apply right away. There’s nothing to save."
      />

      <SettingsTile>
        <div className="flex flex-wrap items-center justify-between gap-3 bg-sunken/35 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-hairline bg-surface text-ink-2">
              <SunMoonIcon className="size-4" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-sm font-semibold text-ink">
                Display preferences
              </h3>
              <p className="text-xs text-ink-3">
                Changes apply immediately across your workspace.
              </p>
            </div>
          </div>
          <span className="rounded-full border border-hairline bg-surface px-2.5 py-0.5 font-mono text-[11px] text-ink-2">
            {currentTheme} · {density}
          </span>
        </div>

        <SettingsRow
          label="Theme"
          description="Follows your system unless you choose."
        >
          <div
            ref={themeGroupRef}
            role="radiogroup"
            aria-label="Theme"
            className="grid gap-3 sm:grid-cols-3"
          >
            {themeOptions.map(([value, label]) => (
              <ChoiceCard
                key={value}
                label={label}
                selected={currentTheme === value}
                tabIndex={currentTheme === value ? 0 : -1}
                onSelect={() => setTheme(value)}
                onKeyDown={(event) =>
                  handleRadioKeyDown(
                    event,
                    themeOptions.map(([v]) => v),
                    currentTheme,
                    setTheme,
                    themeGroupRef.current,
                  )
                }
              >
                <ThemePreview mode={value} />
              </ChoiceCard>
            ))}
          </div>
        </SettingsRow>
        <SettingsRow label="Density" description="Changes row height only.">
          <div
            ref={densityGroupRef}
            role="radiogroup"
            aria-label="Density"
            className="grid gap-3 sm:grid-cols-2"
          >
            {densityOptions.map(([value, label, hint]) => (
              <ChoiceCard
                key={value}
                label={label}
                description={hint}
                selected={density === value}
                tabIndex={density === value ? 0 : -1}
                onSelect={() => setDensity(parseDensity(value))}
                onKeyDown={(event) =>
                  handleRadioKeyDown(
                    event,
                    densityOptions.map(([v]) => v),
                    density,
                    (next) => setDensity(parseDensity(next)),
                    densityGroupRef.current,
                  )
                }
              >
                <DensityPreview density={value} />
              </ChoiceCard>
            ))}
          </div>
        </SettingsRow>
      </SettingsTile>

      <section aria-label="Preview">
        <SettingsTile>
          <div className="flex flex-wrap items-center justify-between gap-3 bg-sunken/35 px-6 py-4">
            <div className="flex items-center gap-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-hairline bg-surface text-ink-2">
                <EyeIcon className="size-4" aria-hidden="true" />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-ink">Live preview</h3>
                <p className="text-xs text-ink-3">
                  See how task lists adapt to your selected theme and density.
                </p>
              </div>
            </div>
            <span className="rounded-full border border-hairline bg-surface px-2.5 py-0.5 font-mono text-[11px] text-ink-2">
              {currentTheme} · {density}
            </span>
          </div>

          <div>
            <p className="flex items-center gap-2 px-6 pt-3.5 pb-1.5 text-sm font-medium text-ink">
              <StatusGlyph status="in-progress" size={14} decorative />
              In progress
              <span className="font-mono text-xs text-ink-3">2</span>
            </p>
            <ul>
              {[
                [
                  "in-progress",
                  "KYR-18",
                  "Fix login redirect loop on expired sessions",
                ],
                ["in-progress", "KYR-22", "Retry failed webhook deliveries"],
              ].map(([status, key, title]) => (
                <li
                  key={key}
                  className="flex h-(--row-h) items-center gap-3 border-t border-hairline/60 px-6"
                >
                  <StatusGlyph status={status!} size={16} />
                  <TaskKey>{key}</TaskKey>
                  <span className="truncate text-sm text-ink">{title}</span>
                </li>
              ))}
            </ul>
          </div>
        </SettingsTile>
      </section>
    </div>
  );
}
