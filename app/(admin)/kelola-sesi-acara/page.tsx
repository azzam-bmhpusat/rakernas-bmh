import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAdminContext } from "@/lib/auth/admin-context";
import {
  SessionManager,
  type AdminSessionItem,
} from "@/components/admin/session-manager";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

function SesiSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-10 w-full rounded-2xl" />
      <Skeleton className="h-96 w-full rounded-3xl" />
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
    <Card className="rounded-3xl border-line bg-white/95 shadow-sm">
      <CardContent className="p-5 sm:p-6">
        <SessionManager
          initialSessions={adminSessions}
          attendancesCountBySession={attendancesCountBySession}
          activeTenantSlug={activeTenant.slug}
          activeTenantName={activeTenant.nama}
        />
      </CardContent>
    </Card>
  );
}

export default function KelolaSesiAcaraPage() {
  return (
    <Suspense fallback={<SesiSkeleton />}>
      <SesiContent />
    </Suspense>
  );
}
