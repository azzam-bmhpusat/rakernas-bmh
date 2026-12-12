import { Suspense } from "react";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { getAdminContext } from "@/lib/auth/admin-context";
import { getRegionMonitoringDetailData } from "@/lib/monitoring-daerah-server";
import { MonitoringDaerahDetail } from "@/components/admin/monitoring-daerah-detail";
import { Skeleton } from "@/components/ui/skeleton";

function MonitoringDetailSkeleton() {
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Skeleton className="h-4 w-44 rounded-md" />
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <Skeleton className="h-8 w-56 rounded-lg" />
            <Skeleton className="h-4 w-72 rounded-md" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-9 w-28 rounded-xl" />
            <Skeleton className="h-9 w-36 rounded-xl" />
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-32 rounded-2xl sm:h-36" />
        ))}
      </div>
      <Skeleton className="h-12 w-full max-w-xl rounded-2xl" />
      <Skeleton className="h-[360px] w-full rounded-2xl" />
    </div>
  );
}

async function MonitoringDaerahDetailContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await connection();
  const [{ slug }, ctx] = await Promise.all([
    params,
    getAdminContext({ allowAllScope: true }),
  ]);

  if (!ctx) redirect("/admin/login?error=forbidden");
  if (!ctx.isSuperAdmin) redirect("/dashboard");

  const normalizedSlug = slug.trim().toLowerCase();
  const tenant = ctx.allTenants.find((t) => t.slug === normalizedSlug);
  if (!tenant) notFound();

  const detail = await getRegionMonitoringDetailData(tenant);
  return <MonitoringDaerahDetail detail={detail} />;
}

export default function MonitoringDaerahDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={<MonitoringDetailSkeleton />}>
      <MonitoringDaerahDetailContent params={params} />
    </Suspense>
  );
}
