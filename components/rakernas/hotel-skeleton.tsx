import { Skeleton } from "@/components/ui/skeleton";

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/** Placeholder Suspense untuk HotelInfo: pencarian kamar, grid kamar, lalu Info & Ketentuan. */
export function HotelSkeleton() {
  return (
    <div role="status" aria-label="Memuat konten" aria-busy className="space-y-14 md:space-y-20">
      <div className="space-y-10">
        <div className="rounded-3xl border bg-card p-4 md:p-7">
          <div className="flex flex-col gap-3 sm:flex-row">
            <Skeleton className="h-14 rounded-2xl sm:flex-1" />
            <Skeleton className="h-14 w-full rounded-2xl sm:w-40" />
          </div>
          <div className="mt-4 flex gap-2">
            {range(4).map((i) => <Skeleton key={i} className="h-9 w-16 rounded-full" />)}
          </div>
        </div>
        <div className="space-y-5">
          <Skeleton className="h-8 w-40" />
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {range(6).map((i) => (
              <li key={i} className="space-y-3 rounded-[20px] border bg-card p-5">
                <div className="flex justify-between">
                  <Skeleton className="h-7 w-24" />
                  <Skeleton className="h-6 w-16 rounded-full" />
                </div>
                {range(2).map((j) => <Skeleton key={j} className="h-14 rounded-[14px]" />)}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <section className="grid gap-8 lg:grid-cols-[360px_1fr] lg:gap-12">
        <div className="space-y-4">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-9 w-3/4" />
          <Skeleton className="h-4 w-full" />
        </div>
        <div className="divide-y rounded-3xl border bg-card px-2 md:px-4">
          {range(4).map((i) => (
            <div key={i} className="flex items-center gap-3 px-3 py-5">
              <Skeleton className="size-10 shrink-0 rounded-xl" />
              <Skeleton className="h-5 w-1/2" />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
