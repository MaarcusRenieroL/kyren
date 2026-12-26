import Link from "next/link";
import { FC } from "react";
import { InfoIcon } from "lucide-react";

import { ActorAvatar } from "~/src/components/actor-avatar";
import { StatusPill } from "~/src/components/projects/list";
import type { ProjectListItem } from "~/src/components/projects/list";

type Props = {
  /** The project as the list reads it, for its health. */
  project: ProjectListItem;
  owner: string;
  startDate: Date;
  teamName?: string | null;
  keyPrefix?: string | null;
  visibility?: "organization" | "team" | "private";
  /** Everyone with work here, lead first. */
  people: string[];
  /** Where to manage who has access, when the viewer may. */
  manageHref?: string | null;
};

const formatDate = (date: Date) => {
  const now = new Date();
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(date.getFullYear() !== now.getFullYear()
      ? { year: "numeric" as const }
      : {}),
  });
};

const visibilityLabel = {
  organization: "Organization",
  team: "Team",
  private: "Private",
} as const;

function Row({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid min-h-10 grid-cols-[88px_minmax(0,1fr)] items-center gap-3 border-b border-hairline/70 py-1.5 last:border-b-0">
      <dt className="text-[13px] text-ink-3">{label}</dt>
      <dd className="min-w-0 text-sm">{children}</dd>
    </div>
  );
}

export const ProjectDetails: FC<Props> = ({
  project,
  owner,
  startDate,
  teamName,
  keyPrefix,
  visibility,
  people,
  manageHref,
}) => (
  <section
    aria-label="Details"
    className="overflow-hidden rounded-2xl border border-hairline bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
  >
    <div className="flex items-center justify-between gap-2 border-b border-hairline/60 bg-sunken/35 px-5 py-3">
      <div className="flex items-center gap-2">
        <InfoIcon className="size-3.5 text-ink-3" aria-hidden="true" />
        <h2 className="text-[13px] font-semibold text-ink">Details</h2>
      </div>
      {visibility ? (
        <span className="rounded-full border border-hairline bg-surface px-2 py-0.5 font-mono text-[10px] text-ink-2">
          {visibilityLabel[visibility]}
        </span>
      ) : null}
    </div>
    <dl className="px-5 py-2">
      <Row label="Status">
        <StatusPill project={project} />
      </Row>
      <Row label="Lead">
        <span className="flex items-center gap-2.5">
          <ActorAvatar name={owner} size={24} />
          <span className="truncate">{owner}</span>
        </span>
      </Row>
      <Row label="Team">
        <span className="flex items-center gap-2.5">
          {teamName ? (
            <span
              aria-hidden="true"
              className="size-2.5 rounded-[3px] border border-hairline bg-tint-teams"
            />
          ) : null}
          <span className={teamName ? "truncate" : "text-ink-3"}>
            {teamName ?? "Workspace level"}
          </span>
        </span>
      </Row>
      <Row label="Start">
        <span className="font-mono text-[13px]">{formatDate(startDate)}</span>
      </Row>
      {keyPrefix ? (
        <Row label="Key prefix">
          <span className="font-mono text-[13px]">{keyPrefix}</span>
        </Row>
      ) : null}
      <Row label="People">
        <span className="flex items-center gap-2">
          <span className="flex">
            {people.slice(0, 6).map((name, index) => (
              <span
                key={`${name}-${index}`}
                title={name}
                className={
                  index
                    ? "-ml-1.5 rounded-full ring-2 ring-surface"
                    : "rounded-full ring-2 ring-surface"
                }
              >
                <ActorAvatar name={name} size={24} />
              </span>
            ))}
          </span>
          {people.length > 6 ? (
            <span className="font-mono text-xs text-ink-3">
              +{people.length - 6}
            </span>
          ) : null}
          <span className="flex-1" />
          {manageHref ? (
            <Link
              href={manageHref}
              className="rounded-md border border-hairline bg-surface px-2 py-0.5 text-xs font-medium text-ink-2 transition-colors hover:border-hairline-strong hover:text-ink focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              Manage
            </Link>
          ) : null}
        </span>
      </Row>
    </dl>
  </section>
);
