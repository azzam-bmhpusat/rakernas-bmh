import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAdminContext } from "@/lib/auth/admin-context";
import {
  AttendanceRekapTable,
  type AttendanceItem,
  type ParticipantItem,
} from "@/components/admin/attendance-rekap-table";
import { Skeleton } from "@/components/ui/skeleton";

function RekapSkeleton() {
  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-3.5 w-32 rounded-md" />
          <Skeleton className="h-8 w-52 rounded-lg" />
          <Skeleton className="h-4 w-72 rounded-md" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-10 w-32 rounded-xl" />
          <Skeleton className="h-10 w-36 rounded-xl" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-24 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-96 w-full rounded-2xl" />
    </div>
  );
}

async function RekapContent() {
  await connection();
  const ctx = await getAdminContext({ allowAllScope: true });
  if (!ctx) redirect("/admin/login?error=forbidden");

  const db = createAdminClient();
  const tenantId = ctx.activeTenantId;

  let sessQuery = db
    .from("sessions")
    .select("id, slug, nama, tanggal, hari, is_active")
    .order("hari", { ascending: true })
    .order("id", { ascending: true });
  let attQuery = db
    .from("attendances")
    .select(
      "id, session_id, guest_id, nama, perwakilan_daerah, jabatan, kategori, is_walk_in, checked_in_at"
    )
    .order("checked_in_at", { ascending: false });
  let partQuery = db
    .from("profiles")
    .select("id, nama, nama_google, email, perwakilan_daerah, jabatan, keterangan_kehadiran")
    .eq("role", "peserta")
    .not("nama", "is", null);

  if (tenantId) {
    sessQuery = sessQuery.eq("tenant_id", tenantId);
    attQuery = attQuery.eq("tenant_id", tenantId);
    partQuery = partQuery.eq("tenant_id", tenantId);
  }

  const [sessRes, attendancesRes, participantsRes] = await Promise.all([
    sessQuery,
    attQuery,
    partQuery,
  ]);

  const rawSessions = sessRes.data || [];
  const rawAttendances = attendancesRes.data || [];

  const sessions = rawSessions.map((s) => ({
    id: s.id,
    nama: s.nama,
    hari: s.hari ?? (s.id <= 3 ? 1 : s.id <= 6 ? 2 : 3),
  }));

  const attendances: AttendanceItem[] = rawAttendances.map((a) => ({
    id: a.id,
    session_id: a.session_id,
    guest_id: a.guest_id,
    nama: a.nama,
    perwakilan_daerah: a.perwakilan_daerah,
    jabatan: a.jabatan,
    kategori: a.kategori,
    is_walk_in: a.is_walk_in,
    checked_in_at: a.checked_in_at,
  }));

  const participants: ParticipantItem[] = (participantsRes.data ?? []).map((p) => ({
    id: p.id,
    nama: p.nama?.trim() || p.nama_google?.trim() || p.email || "Tanpa nama",
    perwakilan_daerah: p.perwakilan_daerah?.trim() || "-",
    jabatan: p.jabatan,
    keterangan_kehadiran: p.keterangan_kehadiran ?? null,
  }));

  const tenantLabel = ctx.isAllScope
    ? "Semua Daerah"
    : ctx.activeTenant?.nama ?? ctx.ownTenant.nama;

  return (
    <AttendanceRekapTable
      attendances={attendances}
      sessions={sessions}
      participants={participants}
      tenantName={tenantLabel}
    />
  );
}

export default function RekapKehadiranPage() {
  return (
    <Suspense fallback={<RekapSkeleton />}>
      <RekapContent />
    </Suspense>
  );
}
