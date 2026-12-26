import { cn } from "@/lib/cn";

/** Loading skeleton: set the size with className (e.g. "h-4 w-32"). */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("skeleton", className)} />;
}

/** Stacked card skeletons; the loading state of list pages. */
export function SkeletonList({ count = 3, label = "Yükleniyor" }: { count?: number; label?: string }) {
  return (
    <div role="status" aria-label={label} className="flex flex-col gap-3">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="rounded-lg border border-line bg-surface p-5">
          <div className="flex items-center gap-4">
            <Skeleton className="h-9 w-20" />
            <Skeleton className="h-3 flex-1" />
            <Skeleton className="h-9 w-20" />
            <Skeleton className="hidden h-10 w-28 sm:block" />
          </div>
          <Skeleton className="mt-4 h-3 w-48" />
        </div>
      ))}
    </div>
  );
}
