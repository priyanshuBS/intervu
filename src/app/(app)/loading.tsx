import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div role="status" aria-label="Loading">
      <Skeleton className="h-56 w-full rounded-3xl" />
      <Skeleton className="mt-5 h-40 w-full rounded-3xl" />
    </div>
  );
}
