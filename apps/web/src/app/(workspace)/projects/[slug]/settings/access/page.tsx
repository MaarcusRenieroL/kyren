import { redirect } from "next/navigation";
import { JSX } from "react";
import { and, eq, isNull } from "@kyren/db/drizzle";
import { db } from "@kyren/db";
import { projects } from "@kyren/db/schema";

import { ProjectAccessSection } from "~/src/components/project-detail/settings/access-section";
import { getDashboardContext } from "~/src/lib/dashboard-context";
import { paths } from "~/src/lib/paths";

type Props = {
  params: Promise<{ slug: string }>;
};

export default async function ProjectAccessSettingsPage({
  params,
}: Props): Promise<JSX.Element> {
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

  if (!project || !can("projects.view", { project })) {
    redirect(paths.projects());
  }

  return <ProjectAccessSection slug={slug} />;
}
