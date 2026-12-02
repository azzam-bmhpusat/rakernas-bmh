import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/** Placeholder Suspense untuk HotelInfo: pencarian, grid kartu kamar, lalu Info & Ketentuan. */
export function HotelSkeleton() {
  return (
    <div role="status" aria-label="Memuat konten" aria-busy className="space-y-14 md:space-y-20">
      <div className="space-y-6">
        <Card>
          <CardContent className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row">
              <Skeleton className="h-11 rounded-lg sm:flex-1" />
              <Skeleton className="h-11 w-full rounded-lg sm:w-36" />
            </div>
            <Skeleton className="h-9 w-full max-w-sm rounded-lg" />
          </CardContent>
        </Card>
        <Skeleton className="h-4 w-48" />
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {range(6).map((i) => (
            <li key={i}>
              <Card className="pt-0 shadow-sm">
                <CardHeader className="gap-2 border-b bg-secondary/70 pt-4">
                  <Skeleton className="h-7 w-32" />
                  <Skeleton className="h-4 w-36" />
                </CardHeader>
                <CardContent className="space-y-3">
                  {range(2).map((j) => (
                    <div key={j} className="flex items-center gap-3">
                      <Skeleton className="size-9 shrink-0 rounded-full" />
                      <div className="flex-1 space-y-1.5">
                        <Skeleton className="h-4 w-3/4" />
                        <Skeleton className="h-3 w-1/2" />
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      </div>

      <section className="grid gap-8 lg:grid-cols-[360px_1fr] lg:gap-12">
        <div className="space-y-4">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-9 w-3/4" />
          <Skeleton className="h-4 w-full" />
        </div>
        <Card className="gap-0 divide-y px-2 py-0 md:px-4">
          {range(4).map((i) => (
            <div key={i} className="flex items-center gap-3 px-3 py-5">
              <Skeleton className="size-10 shrink-0 rounded-xl" />
              <Skeleton className="h-5 w-1/2" />
            </div>
          ))}
        </Card>
      </section>
    </div>
  );
}
