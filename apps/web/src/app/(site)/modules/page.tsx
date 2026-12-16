import type { Metadata } from "next";
import { JSX } from "react";

import { SitePage } from "~/src/components/site/site-page";

export const metadata: Metadata = {
  title: "Modules",
  description:
    "Fourteen modules, one workspace. All fourteen modules are live today.",
};

export default function Page(): JSX.Element {
  return <SitePage page="modules" />;
}
