import { Suspense } from "react";
import { createClient, createPublicServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkAdmin } from "@/lib/auth/admin";
import {
  AttendanceRekapTable,
  type AttendanceItem,
  type ParticipantItem,
} from "@/components/admin/attendance-rekap-table";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

function RekapSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-10 w-full rounded-2xl" />
      <Skeleton className="h-96 w-full rounded-3xl" />
    </div>
  );
}

/** Peserta (role `peserta`) untuk daftar "Belum Hadir"; profil privat, jadi hanya dibaca untuk admin. */
async function loadParticipants(): Promise<ParticipantItem[]> {
  const { isAdmin } = await checkAdmin(await createClient());
  if (!isAdmin) return [];
  const { data, error } = await createAdminClient()
    .from("profiles")
    .select("id, nama, nama_google, email, perwakilan_daerah, jabatan, keterangan_kehadiran")
    .eq("role", "peserta");
  if (error) {
    console.error("Rekap: gagal membaca peserta:", error);
    return [];
  }
  return (data ?? []).map((p) => ({
    id: p.id,
    nama: p.nama?.trim() || p.nama_google?.trim() || p.email || "Tanpa nama",
    perwakilan_daerah: p.perwakilan_daerah?.trim() || "-",
    jabatan: p.jabatan,
    keterangan_kehadiran: p.keterangan_kehadiran ?? null,
  }));
}

async function RekapContent() {
  const supabase = createPublicServerClient();

  const [sessRes, attendancesRes, participants] = await Promise.all([
    supabase
      .from("sessions")
      .select("id, slug, nama, tanggal, hari, is_active")
      .order("id", { ascending: true }),
    supabase
      .from("attendances")
      .select(
        "id, session_id, guest_id, nama, perwakilan_daerah, jabatan, kategori, is_walk_in, checked_in_at"
      )
      .order("checked_in_at", { ascending: false }),
    loadParticipants(),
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

  return (
    <Card className="rounded-3xl border-line bg-white/95 shadow-sm">
      <CardContent className="p-5 sm:p-6">
        <AttendanceRekapTable attendances={attendances} sessions={sessions} participants={participants} />
      </CardContent>
    </Card>
  );
}

export default function RekapKehadiranPage() {
  return (
    <Suspense fallback={<RekapSkeleton />}>
      <RekapContent />
    </Suspense>
  );
}