import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";

export default function ProductLoading() {
  return (
    <div className="container-luxury grid gap-10 pb-20 pt-[120px] lg:grid-cols-2 lg:gap-16">
      <LoadingStatus label="Loading device" />
      <div>
        <Skeleton className="aspect-[4/5] rounded-[28px]" />
        <div className="mt-3 flex gap-2">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="size-16 rounded-2xl" />
          ))}
        </div>
      </div>
      <div className="space-y-4">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-10 w-3/4" />
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-8 w-40" />
        <div className="grid grid-cols-2 gap-2 pt-4">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-14 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-[52px] rounded-full" />
        <Skeleton className="h-[52px] rounded-full" />
      </div>
    </div>
  );
}
