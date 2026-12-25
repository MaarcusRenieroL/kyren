import { Skeleton } from "@kyren/ui/shadcn/skeleton";

export default function Loading() {
  return (
    <div className="grid gap-4 lg:grid-cols-[240px_1fr]" aria-busy="true">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-full" />
        {Array.from({ length: 6 }).map((_, index) => (
          <Skeleton key={index} className="h-7 w-full" />
        ))}
      </div>
      <div className="flex flex-col gap-3">
        <Skeleton className="h-10 w-64 max-w-full" />
        <Skeleton className="h-[60vh] w-full rounded-lg" />
      </div>
    </div>
  );
}
