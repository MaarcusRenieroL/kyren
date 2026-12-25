import { cn } from "@kyren/ui/lib/utils";

/** Column-matched skeleton for the Tasks data table. */
export function TasksTableSkeleton({
  rows = 8,
  className,
}: {
  rows?: number;
  className?: string;
}) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading tasks table"
      className={cn(
        "overflow-hidden rounded-xl border border-hairline bg-surface",
        className,
      )}
    >
      <div className="grid grid-cols-[28px_72px_1fr_110px_96px_130px_96px_32px] items-center gap-3 border-b border-hairline bg-sunken/60 px-4 py-2.5">
        <div className="size-4 animate-pulse rounded bg-sunken" />
        <div className="h-3.5 w-10 animate-pulse rounded bg-sunken" />
        <div className="h-3.5 w-20 animate-pulse rounded bg-sunken" />
        <div className="h-3.5 w-14 animate-pulse rounded bg-sunken" />
        <div className="h-3.5 w-14 animate-pulse rounded bg-sunken" />
        <div className="h-3.5 w-16 animate-pulse rounded bg-sunken" />
        <div className="h-3.5 w-12 animate-pulse rounded bg-sunken" />
        <div className="size-4" />
      </div>
      <div className="divide-y divide-hairline">
        {Array.from({ length: rows }).map((_, index) => (
          <div
            key={index}
            className="grid grid-cols-[28px_72px_1fr_110px_96px_130px_96px_32px] items-center gap-3 px-4 py-3"
          >
            <div className="size-4 animate-pulse rounded bg-sunken" />
            <div className="h-3.5 w-14 animate-pulse rounded bg-sunken" />
            <div className="h-4 w-3/5 animate-pulse rounded bg-sunken" />
            <div className="h-5 w-20 animate-pulse rounded-md bg-sunken" />
            <div className="h-5 w-16 animate-pulse rounded-md bg-sunken" />
            <div className="flex items-center gap-2">
              <div className="size-5 animate-pulse rounded-full bg-sunken" />
              <div className="h-3.5 w-20 animate-pulse rounded bg-sunken" />
            </div>
            <div className="h-3.5 w-14 animate-pulse rounded bg-sunken" />
            <div className="size-5 animate-pulse rounded bg-sunken" />
          </div>
        ))}
      </div>
    </div>
  );
}
