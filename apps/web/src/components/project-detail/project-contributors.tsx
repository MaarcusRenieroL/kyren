import { FC } from "react";
import { UsersIcon } from "lucide-react";
import { cn } from "@kyren/ui/lib/utils";
import { ActorAvatar } from "~/src/components/actor-avatar";

export type Contributor = {
  id?: string;
  name: string;
  open: number;
  lead: boolean;
};

type Props = {
  contributors: Contributor[];
};

/** The people with work in this project: the lead first, then by open work. */
export const ProjectContributors: FC<Props> = ({ contributors }) => (
  <section
    aria-label="Contributors"
    className="flex flex-col overflow-hidden rounded-2xl border border-hairline/80 bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
  >
    <div className="flex items-center justify-between gap-2 border-b border-hairline/60 bg-sunken/35 px-6 py-3.5">
      <div className="flex items-center gap-2.5">
        <UsersIcon className="size-4 text-ink-3" aria-hidden="true" />
        <h2 className="text-[15px] font-semibold text-ink">Contributors</h2>
      </div>
      <span className="rounded-full border border-hairline bg-surface px-2.5 py-0.5 font-mono text-[11px] text-ink-2">
        {contributors.length}
      </span>
    </div>

    <div className="p-5">
      {contributors.length ? (
        <ul className="grid gap-3 sm:grid-cols-2">
          {contributors.map((person, index) => (
            <li
              key={person.id ?? `${person.name}-${index}`}
              className="flex items-center gap-3 rounded-xl border border-hairline bg-surface px-4 py-3"
            >
              <ActorAvatar name={person.name} size={36} />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-medium text-ink">
                  {person.name}
                </span>
                <span className="text-[13px] text-ink-3">
                  {person.lead ? "Project lead" : "Has work here"}
                </span>
              </div>
              <div className="flex flex-col items-end gap-1">
                <span
                  className={cn(
                    "rounded-full border px-2 py-0.5 font-mono text-[11px]",
                    person.lead
                      ? "border-signal/30 bg-signal/10 text-signal"
                      : "border-hairline bg-sunken/60 text-ink-2",
                  )}
                >
                  {person.lead ? "Lead" : "Member"}
                </span>
                <span className="font-mono text-[11px] text-ink-3">
                  {person.open} open
                </span>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-ink-3">
          Nobody has work here yet. Assign a task to bring someone in.
        </p>
      )}
    </div>
  </section>
);
