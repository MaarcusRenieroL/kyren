import { redirect } from "next/navigation";
import { and, eq, isNull } from "@kyren/db/drizzle";
import { db } from "@kyren/db";
import { projects } from "@kyren/db/schema";

import { getDashboardContext } from "~/src/lib/dashboard-context";
import { paths } from "~/src/lib/paths";

type Props = {
  params: Promise<{ slug: string }>;
};

export default async function ProjectsSettingsPage({
  params,
}: Props): Promise<never> {
  const { slug } = await params;
  const { organization, can } = await getDashboardContext();

  const [project] = await db
    .select({
      id: projects.id,
      visibility: projects.visibility,
      teamId: projects.teamId,
    })
    .from(projects)
    .where(
      and(
        eq(projects.slug, slug),
        eq(projects.organizationId, organization.id),
        isNull(projects.deletedAt),
      ),
    )
    .limit(1);

  const scope = project ? { project } : undefined;

  if (!project || !scope || !can("projects.view", scope)) {
    redirect(paths.projects());
  }

  if (can("projects.update", scope)) {
    redirect(paths.projectGeneralSettings(slug));
  }
  if (
    can("projects.settings.manage", scope) ||
    can("projects.members.manage", scope)
  ) {
    redirect(paths.projectAccessSettings(slug));
  }
  if (can("projects.archive", scope) || can("projects.delete", scope)) {
    redirect(paths.projectDangerSettings(slug));
  }

  redirect(paths.projectAccessSettings(slug));
}
