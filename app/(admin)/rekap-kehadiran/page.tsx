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
  if (!ctx) redirect("/login");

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
  const partQuery = tenantId
    ? db
        .from("user_tenant_memberships")
        .select("profiles!inner(id, nama, nama_google, email, perwakilan_daerah, jabatan)")
        .eq("tenant_id", tenantId)
        .eq("role", "peserta")
        .not("profiles.nama", "is", null)
    : db
        .from("profiles")
        .select("id, nama, nama_google, email, perwakilan_daerah, jabatan")
        .eq("role", "peserta")
        .not("nama", "is", null);

  if (tenantId) {
    sessQuery = sessQuery.eq("tenant_id", tenantId);
    attQuery = attQuery.eq("tenant_id", tenantId);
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

  type RawPart = {
    id: string;
    nama: string | null;
    nama_google: string | null;
    email: string | null;
    perwakilan_daerah: string | null;
    jabatan: string | null;
  };
  const partRows: RawPart[] = tenantId
    ? ((participantsRes.data ?? []) as unknown as { profiles: RawPart | RawPart[] | null }[])
        .map((m) => (Array.isArray(m.profiles) ? m.profiles[0] : m.profiles))
        .filter((p): p is RawPart => Boolean(p))
    : ((participantsRes.data ?? []) as unknown as RawPart[]);

  const participants: ParticipantItem[] = partRows.map((p) => ({
    id: p.id,
    nama: p.nama?.trim() || p.nama_google?.trim() || p.email || "Tanpa nama",
    perwakilan_daerah: p.perwakilan_daerah?.trim() || "-",
    jabatan: p.jabatan,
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
