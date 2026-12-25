import { ListSkeleton, PageSkeleton } from "@kyren/ui/components/skeletons";

export default function Loading() {
  return (
    <PageSkeleton>
      <ListSkeleton rows={6} />
    </PageSkeleton>
  );
}
