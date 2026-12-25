import type { Metadata } from "next";
import dynamic from "next/dynamic";

import { Skeleton } from "@kyren/ui/shadcn/skeleton";

const HrOrgChart = dynamic(
  () =>
    import("~/src/components/hr/hr-org-chart").then((mod) => mod.HrOrgChart),
  {
    loading: () => (
      <div className="flex flex-col gap-4" aria-busy="true">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-[60vh] w-full rounded-lg" />
      </div>
    ),
  },
);

export const metadata: Metadata = { title: "Org chart" };

export default function HrOrgChartPage() {
  return <HrOrgChart />;
}
