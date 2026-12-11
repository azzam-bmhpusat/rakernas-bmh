import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAdminContext } from "@/lib/auth/admin-context";
import { TenantManager, type TenantStatRow } from "@/components/admin/tenant-manager";
import { Skeleton } from "@/components/ui/skeleton";

function KelolaDaerahSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-12 w-72 rounded-2xl" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-24 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-96 w-full rounded-3xl" />
    </div>
  );
}

async function KelolaDaerahContent() {
  await connection();
  const ctx = await getAdminContext({ allowAllScope: true });
  if (!ctx) redirect("/admin/login?error=forbidden");
  if (!ctx.isSuperAdmin) redirect("/dashboard");

  const db = createAdminClient();
  const [profilesRes, sessionsRes, attendancesRes] = await Promise.all([
    db.from("profiles").select("tenant_id, role"),
    db.from("sessions").select("tenant_id, is_active"),
    db.from("attendances").select("tenant_id"),
  ]);

  const adminMap = new Map<string, number>();
  const pesertaMap = new Map<string, number>();
  for (const p of profilesRes.data ?? []) {
    const tid = p.tenant_id as string;
    if (p.role === "admin") adminMap.set(tid, (adminMap.get(tid) ?? 0) + 1);
    else if (p.role === "peserta") pesertaMap.set(tid, (pesertaMap.get(tid) ?? 0) + 1);
  }

  const sessionMap = new Map<string, number>();
  const activeSessionMap = new Map<string, number>();
  for (const s of sessionsRes.data ?? []) {
    const tid = s.tenant_id as string;
    sessionMap.set(tid, (sessionMap.get(tid) ?? 0) + 1);
    if (s.is_active !== false) activeSessionMap.set(tid, (activeSessionMap.get(tid) ?? 0) + 1);
  }

  const attendanceMap = new Map<string, number>();
  for (const a of attendancesRes.data ?? []) {
    const tid = a.tenant_id as string;
    attendanceMap.set(tid, (attendanceMap.get(tid) ?? 0) + 1);
  }

  const rows: TenantStatRow[] = ctx.allTenants.map((t) => ({
    ...t,
    adminCount: adminMap.get(t.id) ?? 0,
    pesertaCount: pesertaMap.get(t.id) ?? 0,
    sessionCount: sessionMap.get(t.id) ?? 0,
    activeSessionCount: activeSessionMap.get(t.id) ?? 0,
    attendanceCount: attendanceMap.get(t.id) ?? 0,
  }));

  return (
    <TenantManager
      tenants={rows}
      activeTenantSlug={ctx.activeTenant?.slug ?? null}
    />
  );
}

export default function KelolaDaerahPage() {
  return (
    <Suspense fallback={<KelolaDaerahSkeleton />}>
      <KelolaDaerahContent />
    </Suspense>
  );
}
