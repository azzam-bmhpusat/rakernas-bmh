import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { checkMemberAccess } from "@/lib/auth/member-access";
import { createPublicServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { tenantDisplayPath } from "@/lib/tenant";
import { getTenantBySlug } from "@/lib/tenant-server";
import { normalizeEventDisplayName } from "@/lib/event-title";
import {
  resolveActiveSession,
  type AttendanceData,
  type GuestData,
  type SessionData,
} from "@/lib/display-helpers";
import { ATTENDANCE_COLUMNS, GUEST_COLUMNS } from "@/lib/display-anatomy-model";

export interface DisplayAnatomyData {
  tenantId: string;
  tenantSlug: string;
  eventName: string;
  sessions: SessionData[];
  activeSession: SessionData;
  guests: GuestData[];
  attendances: AttendanceData[];
}

export async function loadDisplayAnatomyData(
  querySesi?: string | string[],
  daerahSlug?: string | null
): Promise<DisplayAnatomyData> {
  await connection();
  const [tenant, access] = await Promise.all([getTenantBySlug(daerahSlug), checkMemberAccess()]);
  if (!tenant) notFound();
  const canViewDisplayAbsen =
    !access.user ||
    access.isSuperAdmin ||
    (tenant.isPusat && access.memberships.some((m) => m.tenant.slug === tenant.slug));
  if (!canViewDisplayAbsen && access.tenant) {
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

  try {
    const [settingsRes, sessRes, guestsRes] = await Promise.all([
      db.from("event_settings").select("event_name").eq("tenant_id", tenant.id).maybeSingle(),
      supabase
        .from("sessions")
        .select("id, slug, nama, tanggal, hari, is_active")
        .eq("tenant_id", tenant.id)
        .order("hari", { ascending: true })
        .order("id", { ascending: true }),
      supabase
        .from("tenant_public_profiles")
        .select(GUEST_COLUMNS)
        .eq("tenant_id", tenant.id)
        .order("perwakilan_daerah", { ascending: true })
        .order("nama", { ascending: true }),
    ]);
    if (settingsRes.data?.event_name) eventName = normalizeEventDisplayName(settingsRes.data.event_name as string);
    if (sessRes.data && sessRes.data.length > 0) sessions = sessRes.data;
    if (guestsRes.data) guests = guestsRes.data;
  } catch (err) {
    console.error("Gagal memuat sesi atau tamu untuk display-anatomy:", err);
  }

  const activeSession = resolveActiveSession(sessions, querySesi);

  if (sessions.length > 0) {
    try {
      const { data } = await supabase
        .from("attendances")
        .select(ATTENDANCE_COLUMNS)
        .eq("tenant_id", tenant.id)
        .eq("session_id", activeSession.id)
        .order("checked_in_at", { ascending: false });
      if (data) attendances = data;
    } catch (err) {
      console.error("Gagal memuat absensi untuk display-anatomy:", err);
    }
  }

  return {
    tenantId: tenant.id,
    tenantSlug: tenant.slug,
    eventName,
    sessions,
    activeSession,
    guests,
    attendances,
  };
}
