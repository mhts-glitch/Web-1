import { cn } from "@/lib/utils";

/** A shimmering placeholder block shown while a page or section loads. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("skeleton rounded-xl", className)} />;
}

export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-4">
      {Array.from({ length: count }, (_, index) => (
        <div key={index}>
          <Skeleton className="aspect-[4/5] rounded-[22px]" />
          <div className="mt-3.5 flex justify-between gap-3">
            <div className="flex-1 space-y-2">
              <Skeleton className="h-2.5 w-14" />
              <Skeleton className="h-3.5 w-3/4" />
            </div>
            <Skeleton className="h-4 w-16" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function LoadingStatus({ label = "Loading" }: { label?: string }) {
  return (
    <span role="status" className="sr-only">
      {label}…
    </span>
  );
}
