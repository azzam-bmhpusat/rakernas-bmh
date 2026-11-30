import { Skeleton } from "@/components/ui/skeleton";

/**
 * Placeholder Suspense untuk halaman Publikasi (galeri, materi, notula).
 * Wrapper meniru markup list aslinya agar tidak terjadi layout shift saat data masuk.
 */

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

function FilterBarSkeleton({ chips = 3, wide = false }: { chips?: number; wide?: boolean }) {
  return (
    <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
      <div className="flex gap-2">
        {range(chips).map((i) => <Skeleton key={i} className="h-10 w-20 rounded-full" />)}
      </div>
      <Skeleton className={wide ? "h-12 w-full rounded-full lg:w-[480px]" : "h-12 w-full rounded-full md:w-80"} />
    </div>
  );
}

function HariHeaderSkeleton() {
  return (
    <div className="flex items-center gap-3 sm:gap-4">
      <Skeleton className="size-10 shrink-0 rounded-full" />
      <div className="space-y-1.5">
        <Skeleton className="h-5 w-16" />
        <Skeleton className="h-3.5 w-32" />
      </div>
      <span aria-hidden className="h-px flex-1 bg-border" />
    </div>
  );
}

function SorotanSkeleton({ cols }: { cols: string }) {
  return (
    <div className={`grid overflow-hidden rounded-[28px] border ${cols}`}>
      <Skeleton className="m-1.5 aspect-video rounded-[22px] lg:aspect-auto lg:min-h-[400px]" />
      <div className="flex flex-col justify-center gap-4 p-6 md:p-10">
        <Skeleton className="h-7 w-48 rounded-full" />
        <Skeleton className="h-8 w-5/6" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="mt-2 h-11 w-full rounded-full sm:w-44" />
      </div>
    </div>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div role="status" aria-label="Memuat konten" aria-busy className="space-y-10 md:space-y-14">
      {children}
    </div>
  );
}

export function GaleriSkeleton() {
  return (
    <Shell>
      <FilterBarSkeleton />
      <SorotanSkeleton cols="lg:grid-cols-[1fr_440px]" />
      <div className="space-y-5">
        <HariHeaderSkeleton />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {range(6).map((i) => (
            <div key={i} className="flex flex-col overflow-hidden rounded-3xl border bg-card">
              <Skeleton className="aspect-[4/3] rounded-none" />
              <div className="flex flex-col gap-2 p-5">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-4 w-full" />
                <div className="mt-2 flex justify-between border-t pt-4">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-4 w-20" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </Shell>
  );
}

export function MateriSkeleton() {
  return (
    <Shell>
      <FilterBarSkeleton wide />
      <SorotanSkeleton cols="lg:grid-cols-[620px_1fr]" />
      <div className="space-y-5">
        <HariHeaderSkeleton />
        <ul className="divide-y overflow-hidden rounded-3xl border bg-card">
          {range(5).map((i) => (
            <li key={i} className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4 sm:flex-nowrap sm:px-6">
              <Skeleton className="h-9 w-12 shrink-0" />
              <Skeleton className="size-11 shrink-0 rounded-xl" />
              <div className="min-w-0 flex-1 basis-40 space-y-2">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3.5 w-1/2" />
              </div>
              <Skeleton className="h-10 w-full rounded-full sm:w-28" />
            </li>
          ))}
        </ul>
      </div>
    </Shell>
  );
}

export function NotulaSkeleton() {
  return (
    <div role="status" aria-label="Memuat konten" aria-busy className="space-y-10">
      <FilterBarSkeleton chips={3} />
      <div className="grid gap-8 lg:grid-cols-[1fr_360px] lg:items-start">
        <div className="space-y-4 rounded-[28px] border p-6 lg:order-last">
          <Skeleton className="h-7 w-40 rounded-full" />
          <Skeleton className="h-6 w-3/4" />
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
            {range(3).map((i) => <Skeleton key={i} className="h-16 rounded-2xl" />)}
          </div>
          <Skeleton className="h-2 w-full rounded-full" />
        </div>
        <div className="space-y-5">
          <HariHeaderSkeleton />
          {range(3).map((i) => (
            <div key={i} className="space-y-4 rounded-3xl border bg-card p-5 md:p-6">
              <div className="flex justify-between gap-2">
                <Skeleton className="h-6 w-24 rounded-full" />
                <Skeleton className="h-4 w-28" />
              </div>
              <Skeleton className="h-6 w-4/5" />
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-24 rounded-2xl" />
              <Skeleton className="ml-auto h-10 w-full rounded-full sm:w-52" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
