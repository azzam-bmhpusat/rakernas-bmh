import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { checkMemberAccess } from "@/lib/auth/member-access";
import { createPublicServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getTenantBySlug } from "@/lib/tenant-server";
import { normalizeEventDisplayName } from "@/lib/event-title";
import { tenantDisplayPath } from "@/lib/tenant";
import { AttendanceBoard } from "@/components/display/attendance-board";
import {
  resolveActiveSession,
  toAvatarMap,
  type SessionData,
  type GuestData,
  type AttendanceData,
} from "@/lib/display-helpers";

export async function DisplayPageContent({
  daerahSlug,
  querySesi,
}: {
  daerahSlug?: string | null;
  querySesi?: string | string[];
}) {
  await connection();
  const [tenant, access] = await Promise.all([getTenantBySlug(daerahSlug), checkMemberAccess()]);
  if (!tenant) notFound();
  const canViewDisplay =
    !access.user ||
    access.isSuperAdmin ||
    access.memberships.some((m) => m.tenant.slug === tenant.slug);
  if (!canViewDisplay && access.tenant) {
    redirect(tenantDisplayPath(access.tenant.slug, "display"));
  }

  const defaultEventName = tenant.isPusat
    ? process.env.NEXT_PUBLIC_EVENT_NAME || "Silaturahim & Rapat Kerja BMH 2027"
    : `Rapat Kerja ${tenant.nama}`;

  const supabase = createPublicServerClient();
  const db = createAdminClient();

  let eventName = defaultEventName;
  let sessions: SessionData[] = [];
  let guests: GuestData[] = [];
  let attendances: AttendanceData[] = [];
  let avatars: Record<string, string> = {};

  try {
    const [settingsRes, sessRes, guestsRes, avatarsRes] = await Promise.all([
      db.from("event_settings").select("event_name").eq("tenant_id", tenant.id).maybeSingle(),
      supabase
        .from("sessions")
        .select("id, slug, nama, tanggal, hari, is_active")
        .eq("tenant_id", tenant.id)
        .order("hari", { ascending: true })
        .order("id", { ascending: true }),
      supabase
        .from("display_peserta")
        .select("id, nama, perwakilan_daerah, jabatan, kategori")
        .eq("tenant_id", tenant.id)
        .order("perwakilan_daerah", { ascending: true })
        .order("nama", { ascending: true }),
      supabase
        .from("display_avatars")
        .select("id, avatar_url")
        .eq("tenant_id", tenant.id),
    ]);

    if (settingsRes.data?.event_name) {
      eventName = normalizeEventDisplayName(settingsRes.data.event_name as string);
    }
    if (avatarsRes.data) {
      avatars = toAvatarMap(avatarsRes.data);
    }
    if (sessRes.data && sessRes.data.length > 0) {
      sessions = sessRes.data;
    }
    if (guestsRes.data && guestsRes.data.length > 0) {
      guests = guestsRes.data;
    }
  } catch (err) {
    console.error("Gagal memuat sesi atau tamu awal:", err);
  }

  const activeSession = resolveActiveSession(sessions, querySesi);

  if (sessions.length > 0) {
    try {
      const { data: rawAttendances } = await supabase
        .from("attendances")
        .select(
          "id, session_id, guest_id, nama, perwakilan_daerah, jabatan, kategori, is_walk_in, checked_in_at"
        )
        .eq("tenant_id", tenant.id)
        .eq("session_id", activeSession.id)
        .order("checked_in_at", { ascending: false });

      if (rawAttendances) {
        attendances = rawAttendances;
      }
    } catch (err) {
      console.error("Gagal memuat absensi sesi aktif:", err);
    }
  }

  return (
    <div className="flex flex-1 flex-col justify-between min-h-0">
      <AttendanceBoard
        eventName={eventName}
        initialSessions={sessions}
        activeSession={activeSession}
        initialGuests={guests}
        initialAttendances={attendances}
        initialAvatars={avatars}
        tenantId={tenant.id}
        basePath={tenantDisplayPath(tenant.slug, "display")}
      />
    </div>
  );
}
