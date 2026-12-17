import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { BENTO_GRID, BentoCard, BentoSkeleton, BentoTile } from "@/components/admin/bento-card";
import { AdminPage } from "@/components/motion/admin-motion";
import { Skeleton } from "@/components/ui/skeleton";
import { getAdminContext } from "@/lib/auth/admin-context";
import { dashboardMenu, type BentoKey } from "@/lib/dashboard-menu";
import { dashboardLoaders } from "@/lib/dashboard-stats";

/** Kotak yang datanya nasional saat Super Admin memilih "Semua Daerah". */
const FOLLOWS_ALL_SCOPE: BentoKey[] = ["rekap", "monitoring", "users", "daerah"];

function DashboardSkeleton() {
  return (
    <div className="@container space-y-4">
      <div className="space-y-2">
        <Skeleton className="h-8 w-48 rounded-lg" />
        <Skeleton className="h-4 w-64 rounded-md" />
      </div>
      <div className={BENTO_GRID}>
        {(["large", "large", "wide", "wide", "small", "small", "small", "small"] as const).map((size, i) => (
          <BentoSkeleton key={i} size={size} />
        ))}
      </div>
    </div>
  );
}

async function DashboardContent() {
  await connection();
  const ctx = await getAdminContext({ allowAllScope: true });
  if (!ctx) redirect("/login");

  const tenant = ctx.activeTenant ?? ctx.ownTenant;
  const loaders = dashboardLoaders(ctx);
  const items = dashboardMenu({
    isSuperAdmin: ctx.isSuperAdmin,
    tenantSlug: ctx.activeTenant?.slug ?? null,
  });

  return (
    <AdminPage className="@container space-y-4">
      <header>
        <h1 className="font-heading text-2xl font-bold text-primary sm:text-[28px]">Dashboard</h1>
        <p className="text-sm text-ink-muted">
          Ringkasan semua menu admin • {ctx.isAllScope ? "Semua Daerah" : tenant.nama}
        </p>
      </header>

      <div className={BENTO_GRID}>
        {items.map((item) => {
          const load = loaders[item.key];
          const scope = ctx.isAllScope && load && !FOLLOWS_ALL_SCOPE.includes(item.key) ? tenant.nama : undefined;
          return load ? (
            <Suspense key={item.key} fallback={<BentoSkeleton size={item.size} />}>
              <BentoTile item={item} scope={scope} load={load} />
            </Suspense>
          ) : (
            <BentoCard key={item.key} item={item} />
          );
        })}
      </div>
    </AdminPage>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardContent />
    </Suspense>
  );
}
