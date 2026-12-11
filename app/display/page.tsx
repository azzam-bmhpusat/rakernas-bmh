import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { DisplayPageContent } from "@/components/display/display-page-content";

interface DisplayPageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

async function DisplayLoader({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const resolvedParams = await searchParams;
  const querySesi = resolvedParams?.sesi;
  const rawDaerah = resolvedParams?.daerah;
  const daerahSlug = Array.isArray(rawDaerah) ? rawDaerah[0] : rawDaerah;

  return <DisplayPageContent daerahSlug={daerahSlug} querySesi={querySesi} />;
}

export function DisplaySkeleton() {
  return (
    <div className="flex-1 flex flex-col justify-between min-h-0 space-y-6">
      <div className="flex items-center justify-between min-h-[90px] border-b border-border/40 pb-4">
        <div className="space-y-2">
          <Skeleton className="h-4 w-40 bg-white/10" />
          <Skeleton className="h-10 w-96 bg-white/10" />
        </div>
        <div className="space-y-2 text-right flex flex-col items-end">
          <Skeleton className="h-8 w-44 bg-white/10" />
          <Skeleton className="h-5 w-32 bg-white/10" />
        </div>
      </div>

      <div className="space-y-2 py-2">
        <Skeleton className="h-8 w-64 bg-white/10" />
        <Skeleton className="h-2 w-full rounded-full bg-white/10" />
      </div>

      <div className="grid grid-cols-2 gap-8 flex-1 min-h-0">
        <Skeleton className="h-full rounded-2xl bg-white/5 border border-white/10" />
        <Skeleton className="h-full rounded-2xl bg-white/5 border border-white/10" />
      </div>

      <div className="min-h-[52px] xl:min-h-[56px] flex items-center justify-between border-t border-border/40 pt-2 pb-1 gap-2 xl:gap-4 shrink-0">
        <Skeleton className="h-5 w-36 bg-white/10 shrink-0" />
        <Skeleton className="h-7 w-80 max-w-md rounded-xl bg-white/10" />
        <Skeleton className="h-5 w-48 bg-white/10 shrink-0" />
      </div>
    </div>
  );
}

export default function DisplayPage({ searchParams }: DisplayPageProps) {
  return (
    <main className="display-theme display-bg w-screen h-screen overflow-hidden text-foreground p-6 xl:p-10 flex flex-col justify-between select-none">
      <Suspense fallback={<DisplaySkeleton />}>
        <DisplayLoader searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
