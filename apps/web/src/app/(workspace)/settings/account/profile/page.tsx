import { JSX } from "react";

import { DataExportSection } from "~/src/components/workspace/settings/data-export-section";
import { ProfileSection } from "~/src/components/workspace/settings/account-sections";
import { getDashboardContext } from "~/src/lib/dashboard-context";
import { getViewerTimeZone } from "~/src/lib/viewer-time-zone";

export const metadata = { title: "Profile" };

export default async function ProfileSectionPage(): Promise<JSX.Element> {
  const [{ session, organization, roles }, timeZone] = await Promise.all([
    getDashboardContext(),
    getViewerTimeZone(),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <ProfileSection
        name={session.user.name}
        email={session.user.email}
        organizationName={organization.name}
        role={roles.organization}
        timeZone={timeZone}
      />
      <DataExportSection />
    </div>
  );
}
