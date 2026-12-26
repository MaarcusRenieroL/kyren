import { listModules, type ModuleNavLink } from "@kyren/modules";

import type { ShellModule } from "~/src/components/shell/app-sidebar";
import { paths } from "~/src/lib/paths";
import { sidebarSections } from "~/src/lib/sidebar-navigation";

type Reachable = Record<string, boolean>;

const order = sidebarSections.flatMap((section) => section.modules);

function sidebarRank(id: string) {
  const index = order.indexOf(id);
  return index === -1 ? order.length : index;
}

/**
 * What the sidebar and the page-level navigation show, from the module
 * manifests: one top-level entry per module the user can reach, and each
 * module's sub-pages for its own pages. Permission and module gating is the
 * same as it has always been.
 */
export function buildShell(
  enabledModules: string[],
  reachable: Reachable,
  options: { overview?: boolean } = {},
) {
  const enabled = new Set(enabledModules);
  const allowed = (link: { permission?: string }) =>
    !link.permission || (reachable[link.permission] ?? false);
  const modules: ShellModule[] = [];
  const teamHref = "/settings/organization/members";
  const moduleNav: Record<string, ModuleNavLink[]> = {};

  for (const manifest of listModules()) {
    if (!enabled.has(manifest.id)) continue;

    const items = manifest.nav.flatMap((section) => section.items);

    if (manifest.id === "settings") {
      // Sidebar Settings represents Organization settings; Account settings live
      // in the top-right user menu.
      const href = reachable["org.settings.update"]
        ? paths.generalSettings()
        : reachable["tasks.view"]
          ? paths.automationsSettings()
          : paths.dangerSettings();

      modules.push({
        id: "settings",
        label: "Settings",
        href,
        icon: "Settings",
        base: "/settings/organization",
      });

      continue;
    }

    for (const item of items) {
      if (!allowed(item)) continue;

      modules.push({
        id: manifest.id,
        // The dashboard is the Today screen.
        label: manifest.id === "dashboard" ? "Today" : item.label,
        href: item.href,
        icon: item.icon,
        base: manifest.basePath,
      });
      moduleNav[manifest.id] = (item.children ?? []).filter(allowed);
    }
  }

  // People live under settings, but they are a first-class place to go.
  if (enabled.has("settings") && reachable["members.view"]) {
    modules.push({
      id: "team",
      label: "Team",
      href: teamHref,
      icon: "Users",
      base: teamHref,
      bases: [paths.invitationsSettings(), paths.teamsSettings()],
    });
  }

  if (options.overview) {
    modules.push({
      id: "overview",
      label: "Overview",
      href: "/overview",
      icon: "Gauge",
      base: "/overview",
      bases: [
        paths.rolesSettings(),
        paths.modulesSettings(),
        paths.auditLogSettings(),
      ],
    });
  }

  modules.sort((a, b) => sidebarRank(a.id) - sidebarRank(b.id));

  return { modules, moduleNav };
}
