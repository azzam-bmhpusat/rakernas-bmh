import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { TenantInfo } from "@/lib/tenant";
import {
  buildNationalMonitoringOverview,
  buildRegionMonitoringDetail,
  type NationalMonitoringOverview,
  type RawAlbumRow,
  type RawAttendanceRow,
  type RawContributionRow,
  type RawEventSettingRow,
  type RawHighlightRow,
  type RawMateriRow,
  type RawNotulaRow,
  type RawParticipantRow,
  type RawSessionRow,
  type RegionMonitoringDetail,
} from "@/lib/monitoring-daerah";

const PAGE_SIZE = 1000;
type AdminDb = ReturnType<typeof createAdminClient>;

interface FetchOptions {
  tenantId?: string;
  onlyPeserta?: boolean;
  orderBy?: { column: string; ascending?: boolean }[];
}

async function fetchAllPages<T>(
  db: AdminDb,
  table: string,
  columns: string,
  options: FetchOptions = {}
): Promise<T[]> {
  const rows: T[] = [];
  const orders = options.orderBy ?? [{ column: "id", ascending: true }];

  for (let from = 0; ; from += PAGE_SIZE) {
    let query = db.from(table).select(columns);
    if (options.tenantId) {
      query = query.eq("tenant_id", options.tenantId);
    }
    if (options.onlyPeserta) {
      query = query.eq("role", "peserta").not("nama", "is", null);
    }
    for (const o of orders) {
      query = query.order(o.column, { ascending: o.ascending ?? true });
    }
    const { data, error } = await query.range(from, from + PAGE_SIZE - 1);
    if (error) {
      throw new Error(`Gagal memuat ${table} untuk monitoring: ${error.message}`);
    }
    rows.push(...((data ?? []) as T[]));
    if (!data || data.length < PAGE_SIZE) return rows;
  }
}

interface RawMembershipParticipantRow {
  user_id: string;
  tenant_id: string;
  profiles:
    | Omit<RawParticipantRow, "tenant_id">
    | Omit<RawParticipantRow, "tenant_id">[]
    | null;
}

async function fetchPesertaMemberships(
  db: AdminDb,
  tenantId?: string
): Promise<RawParticipantRow[]> {
  const rows: RawParticipantRow[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    let query = db
      .from("user_tenant_memberships")
      .select("user_id, tenant_id, profiles!inner(id, nama, nama_google, email, perwakilan_daerah, jabatan)")
      .eq("role", "peserta")
      .not("profiles.nama", "is", null)
      .order("tenant_id", { ascending: true })
      .order("user_id", { ascending: true });
    if (tenantId) {
      query = query.eq("tenant_id", tenantId);
    }
    const { data, error } = await query.range(from, from + PAGE_SIZE - 1);
    if (error) {
      throw new Error(`Gagal memuat user_tenant_memberships untuk monitoring: ${error.message}`);
    }
    for (const m of (data ?? []) as unknown as RawMembershipParticipantRow[]) {
      const p = Array.isArray(m.profiles) ? m.profiles[0] : m.profiles;
      if (!p) continue;
      rows.push({ ...p, tenant_id: m.tenant_id });
    }
    if (!data || data.length < PAGE_SIZE) return rows;
  }
}

export async function getNationalMonitoringData(
  tenants: TenantInfo[]
): Promise<NationalMonitoringOverview> {
  const db = createAdminClient();

  const [
    eventSettings,
    participants,
    sessions,
    attendances,
    albums,
    contributions,
    materials,
    minutes,
    highlights,
  ] = await Promise.all([
    fetchAllPages<RawEventSettingRow>(db, "event_settings", "tenant_id, event_name, venue_name", {
      orderBy: [{ column: "tenant_id", ascending: true }],
    }),
    fetchPesertaMemberships(db),
    fetchAllPages<RawSessionRow>(db, "sessions", "id, tenant_id, nama, tanggal, hari, is_active", {
      orderBy: [
        { column: "hari", ascending: true },
        { column: "id", ascending: true },
      ],
    }),
    fetchAllPages<RawAttendanceRow>(
      db,
      "attendances",
      "id, tenant_id, session_id, guest_id, nama, perwakilan_daerah, is_walk_in, checked_in_at",
      {
        orderBy: [
          { column: "checked_in_at", ascending: false },
          { column: "id", ascending: true },
        ],
      }
    ),
    fetchAllPages<RawAlbumRow>(
      db,
      "gallery_albums",
      "id, tenant_id, judul, tanggal, lokasi, jumlah_foto, cover_path, deskripsi, drive_url, urutan, updated_at",
      {
        orderBy: [
          { column: "urutan", ascending: true },
          { column: "id", ascending: true },
        ],
      }
    ),
    fetchAllPages<RawContributionRow>(
      db,
      "gallery_contributions",
      "id, tenant_id, uploader_name, storage_path, created_at",
      {
        orderBy: [
          { column: "created_at", ascending: false },
          { column: "id", ascending: false },
        ],
      }
    ),
    fetchAllPages<RawMateriRow>(
      db,
      "presentation_materials",
      "id, tenant_id, judul, pemateri, jabatan, sesi, tanggal, waktu, format, ukuran, deskripsi, source_type, file_path, file_name, drive_url, urutan, updated_at",
      {
        orderBy: [
          { column: "urutan", ascending: true },
          { column: "id", ascending: true },
        ],
      }
    ),
    fetchAllPages<RawNotulaRow>(
      db,
      "meeting_minutes",
      "id, tenant_id, judul, tanggal, waktu, tempat, notulis, jumlah_peserta, sesi, status, drive_url, urutan, updated_at",
      {
        orderBy: [
          { column: "urutan", ascending: true },
          { column: "id", ascending: true },
        ],
      }
    ),
    fetchAllPages<RawHighlightRow>(
      db,
      "meeting_highlights",
      "id, tenant_id, nilai, label, urutan",
      {
        orderBy: [
          { column: "urutan", ascending: true },
          { column: "id", ascending: true },
        ],
      }
    ),
  ]);

  return buildNationalMonitoringOverview({
    tenants,
    eventSettings,
    participants,
    sessions,
    attendances,
    albums,
    contributions,
    materials,
    minutes,
    highlights,
  });
}

export async function getRegionMonitoringDetailData(
  tenant: TenantInfo
): Promise<RegionMonitoringDetail> {
  const db = createAdminClient();
  const tid = tenant.id;

  const [
    eventRes,
    participants,
    sessions,
    attendances,
    albums,
    contributions,
    materials,
    minutes,
    highlights,
  ] = await Promise.all([
    db
      .from("event_settings")
      .select("tenant_id, event_name, venue_name")
      .eq("tenant_id", tid)
      .maybeSingle(),
    fetchPesertaMemberships(db, tid),
    fetchAllPages<RawSessionRow>(db, "sessions", "id, tenant_id, nama, tanggal, hari, is_active", {
      tenantId: tid,
      orderBy: [
        { column: "hari", ascending: true },
        { column: "id", ascending: true },
      ],
    }),
    fetchAllPages<RawAttendanceRow>(
      db,
      "attendances",
      "id, tenant_id, session_id, guest_id, nama, perwakilan_daerah, is_walk_in, checked_in_at",
      {
        tenantId: tid,
        orderBy: [
          { column: "checked_in_at", ascending: false },
          { column: "id", ascending: true },
        ],
      }
    ),
    fetchAllPages<RawAlbumRow>(
      db,
      "gallery_albums",
      "id, tenant_id, judul, tanggal, lokasi, jumlah_foto, cover_path, deskripsi, drive_url, urutan, updated_at",
      {
        tenantId: tid,
        orderBy: [
          { column: "urutan", ascending: true },
          { column: "id", ascending: true },
        ],
      }
    ),
    fetchAllPages<RawContributionRow>(
      db,
      "gallery_contributions",
      "id, tenant_id, uploader_name, storage_path, created_at",
      {
        tenantId: tid,
        orderBy: [
          { column: "created_at", ascending: false },
          { column: "id", ascending: false },
        ],
      }
    ),
    fetchAllPages<RawMateriRow>(
      db,
      "presentation_materials",
      "id, tenant_id, judul, pemateri, jabatan, sesi, tanggal, waktu, format, ukuran, deskripsi, source_type, file_path, file_name, drive_url, urutan, updated_at",
      {
        tenantId: tid,
        orderBy: [
          { column: "urutan", ascending: true },
          { column: "id", ascending: true },
        ],
      }
    ),
    fetchAllPages<RawNotulaRow>(
      db,
      "meeting_minutes",
      "id, tenant_id, judul, tanggal, waktu, tempat, notulis, jumlah_peserta, sesi, status, drive_url, urutan, updated_at",
      {
        tenantId: tid,
        orderBy: [
          { column: "urutan", ascending: true },
          { column: "id", ascending: true },
        ],
      }
    ),
    fetchAllPages<RawHighlightRow>(
      db,
      "meeting_highlights",
      "id, tenant_id, nilai, label, urutan",
      {
        tenantId: tid,
        orderBy: [
          { column: "urutan", ascending: true },
          { column: "id", ascending: true },
        ],
      }
    ),
  ]);

  if (eventRes.error) {
    throw new Error(`Gagal memuat event_settings untuk monitoring: ${eventRes.error.message}`);
  }

  return buildRegionMonitoringDetail({
    tenant,
    eventSetting: (eventRes.data as RawEventSettingRow | null) ?? null,
    participants,
    sessions,
    attendances,
    albums,
    contributions,
    materials,
    minutes,
    highlights,
  });
}
