"use client";

import type { SitePageProps } from "./page-builder/builder-types";
import { AboutPage } from "./template/info/about-page";
import { ChangelogPage } from "./template/info/changelog-page";
import { RoadmapPage } from "./template/info/roadmap-page";
import { SecurityPage } from "./template/info/security-page";
import { StatusPage } from "./template/info/status-page";
import { LegalPage, type LegalDocKey } from "./template/legal/legal-page";
import { ModuleDetailPage } from "./template/module-detail/module-detail-page";
import { ModulesPage } from "./template/modules/modules-page";
import { PricingPage } from "./template/pricing/pricing-page";

export type { SitePageName } from "./page-builder/builder-types";

export function SitePage(props: SitePageProps) {
  switch (props.page) {
    case "modules":
      return <ModulesPage />;
    case "module":
      return <ModuleDetailPage slug={props.module ?? "tasks"} />;
    case "pricing":
      return <PricingPage />;
    case "roadmap":
      return <RoadmapPage />;
    case "security":
      return <SecurityPage />;
    case "changelog":
      return <ChangelogPage />;
    case "status":
      return <StatusPage />;
    case "about":
      return <AboutPage />;
    case "legal":
      return <LegalPage doc={(props.doc ?? "privacy") as LegalDocKey} />;
    default:
      return null;
  }
}
