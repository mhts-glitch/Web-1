import { LoadingStatus, ProductGridSkeleton, Skeleton } from "@/components/ui/skeleton";

export default function BrandLoading() {
  return (
    <div className="container-luxury pb-20 pt-[100px]">
      <LoadingStatus label="Loading the collection" />
      <Skeleton className="h-3 w-24" />
      <Skeleton className="mt-4 h-10 w-72 max-w-full" />
      <div className="mt-8 flex gap-2">
        {Array.from({ length: 5 }, (_, index) => (
          <Skeleton key={index} className="h-9 w-24 rounded-full" />
        ))}
      </div>
      <div className="mt-8">
        <ProductGridSkeleton />
      </div>
    </div>
  );
}
