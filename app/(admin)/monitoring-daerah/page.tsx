import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getAdminContext } from "@/lib/auth/admin-context";
import { getNationalMonitoringData } from "@/lib/monitoring-daerah-server";
import { MonitoringDaerahBoard } from "@/components/admin/monitoring-daerah-board";
import { Skeleton } from "@/components/ui/skeleton";

function MonitoringSkeleton() {
  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-6 w-44 rounded-full" />
          <Skeleton className="h-8 w-64 rounded-lg" />
          <Skeleton className="h-4 w-80 rounded-md" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-10 w-48 rounded-xl" />
          <Skeleton className="h-10 w-36 rounded-xl" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-32 rounded-2xl sm:h-36" />
        ))}
      </div>
      <Skeleton className="h-12 w-full max-w-2xl rounded-2xl" />
      <Skeleton className="h-[420px] w-full rounded-2xl" />
    </div>
  );
}

async function MonitoringDaerahContent() {
  await connection();
  const ctx = await getAdminContext({ allowAllScope: true });
  if (!ctx) redirect("/admin/login?error=forbidden");
  if (!ctx.isSuperAdmin) redirect("/dashboard");

  const overview = await getNationalMonitoringData(ctx.allTenants);
  return <MonitoringDaerahBoard overview={overview} />;
}

export default function MonitoringDaerahPage() {
  return (
    <Suspense fallback={<MonitoringSkeleton />}>
      <MonitoringDaerahContent />
    </Suspense>
  );
}
