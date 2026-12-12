import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAdminContext } from "@/lib/auth/admin-context";
import {
  SessionManager,
  type AdminSessionItem,
} from "@/components/admin/session-manager";
import { Skeleton } from "@/components/ui/skeleton";

function SesiSkeleton() {
  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-3.5 w-32 rounded-md" />
          <Skeleton className="h-8 w-52 rounded-lg" />
          <Skeleton className="h-4 w-72 rounded-md" />
        </div>
        <Skeleton className="h-10 w-36 rounded-xl" />
      </div>
      <Skeleton className="h-14 w-full rounded-2xl" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-56 rounded-2xl" />
        ))}
      </div>
    </div>
  );
}

async function SesiContent() {
  await connection();
  const ctx = await getAdminContext();
  if (!ctx) redirect("/admin/login?error=forbidden");

  const activeTenant = ctx.activeTenant ?? ctx.ownTenant;
  const db = createAdminClient();

  const [sessRes, attendancesRes] = await Promise.all([
    db
      .from("sessions")
      .select("id, slug, nama, tanggal, hari, is_active")
      .eq("tenant_id", activeTenant.id)
      .order("hari", { ascending: true })
      .order("id", { ascending: true }),
    db
      .from("attendances")
      .select("id, session_id")
      .eq("tenant_id", activeTenant.id),
  ]);

  const rawSessions = sessRes.data || [];
  const rawAttendances = attendancesRes.data || [];

  const adminSessions: AdminSessionItem[] = rawSessions.map((s) => ({
    id: s.id,
    slug: s.slug,
    nama: s.nama,
    hari: s.hari ?? (s.id <= 3 ? 1 : s.id <= 6 ? 2 : 3),
    tanggal: s.tanggal,
    is_active: s.is_active !== false,
  }));

  const attendancesCountBySession = rawAttendances.reduce(
    (acc, a) => {
      acc[a.session_id] = (acc[a.session_id] || 0) + 1;
      return acc;
    },
    {} as Record<number, number>
  );

  return (
    <SessionManager
      initialSessions={adminSessions}
      attendancesCountBySession={attendancesCountBySession}
      activeTenantSlug={activeTenant.slug}
      activeTenantName={activeTenant.nama}
    />
  );
}

export default function KelolaSesiAcaraPage() {
  return (
    <Suspense fallback={<SesiSkeleton />}>
      <SesiContent />
    </Suspense>
  );
}
