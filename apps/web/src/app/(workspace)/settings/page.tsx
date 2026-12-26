import { redirect } from "next/navigation";
import { getDashboardContext } from "~/src/lib/dashboard-context";
import { paths } from "~/src/lib/paths";

export default async function SettingsPage(): Promise<never> {
  const { can } = await getDashboardContext();

  redirect(
    can("org.settings.update")
      ? paths.generalSettings()
      : "/settings/account/profile",
  );
}
