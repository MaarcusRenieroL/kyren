import { eq, sql } from "@kyren/db/drizzle";
import { projects } from "@kyren/db/schema";

export const createTaskKeyPrefixBase = (slug: string) => {
  const parts = slug.split("-").filter(Boolean);
  const prefix =
    parts.length > 1
      ? parts.map((part) => part[0]).join("")
      : parts[0]?.slice(0, 6);

  return (
    (prefix ?? "task")
      .replace(/[^a-z0-9]/gi, "")
      .toUpperCase()
      .slice(0, 10) || "TASK"
  );
};

export const createUniqueTaskKeyPrefix = async ({
  db,
  organizationId,
  slug,
}: {
  db: Pick<typeof import("@kyren/db").db, "select" | "execute">;
  organizationId: string;
  slug: string;
}) => {
  await db.execute(
    sql`select pg_advisory_xact_lock(hashtextextended(${`project_prefix:${organizationId}`}, 0))`,
  );

  const basePrefix = createTaskKeyPrefixBase(slug);
  const existingProjects = await db
    .select({ taskKeyPrefix: projects.taskKeyPrefix })
    .from(projects)
    .where(eq(projects.organizationId, organizationId));

  const existingPrefixes = new Set(
    existingProjects.map((project) => project.taskKeyPrefix),
  );

  if (!existingPrefixes.has(basePrefix)) {
    return basePrefix;
  }

  let suffix = 2;

  while (true) {
    const suffixText = String(suffix);
    const baseLen = Math.max(1, 10 - suffixText.length);
    const candidate = `${basePrefix.slice(0, baseLen)}${suffixText}`;

    if (!existingPrefixes.has(candidate)) {
      return candidate;
    }

    suffix += 1;
  }
};
