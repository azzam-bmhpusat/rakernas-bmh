import { personKey, resolveSessionHari } from "@/lib/attendance-export";
import {
  contentImageUrl,
  formatTanggal,
  materiDownloadUrl,
  type MateriFormat,
  type MateriSourceType,
  type NotulaSesi,
} from "@/lib/content/schema";
import type { TenantInfo } from "@/lib/tenant";

export interface RawEventSettingRow {
  tenant_id: string;
  event_name?: string | null;
  venue_name?: string | null;
}

export interface RawParticipantRow {
  id: string;
  tenant_id: string;
  nama: string | null;
  nama_google?: string | null;
  email?: string | null;
  perwakilan_daerah: string | null;
  jabatan?: string | null;
}

export interface RawSessionRow {
  id: number;
  tenant_id: string;
  nama: string;
  tanggal?: string | null;
  hari?: number | null;
  is_active?: boolean | null;
}

export interface RawAttendanceRow {
  id: string;
  tenant_id: string;
  session_id: number;
  guest_id?: string | null;
  nama: string;
  perwakilan_daerah: string;
  is_walk_in: boolean;
  checked_in_at: string;
}

export interface RawAlbumRow {
  id: number;
  tenant_id: string;
  judul: string;
  tanggal: string;
  lokasi: string;
  jumlah_foto: number;
  cover_path: string;
  deskripsi?: string | null;
  drive_url?: string | null;
  urutan?: number | null;
  updated_at?: string | null;
}

export interface RawContributionRow {
  id: number;
  tenant_id: string;
  uploader_name: string;
  storage_path: string;
  created_at: string;
}

export interface RawMateriRow {
  id: number;
  tenant_id: string;
  judul: string;
  pemateri: string;
  jabatan?: string | null;
  sesi: string;
  tanggal: string;
  waktu?: string | null;
  format: string;
  ukuran?: string | null;
  deskripsi?: string | null;
  source_type?: string | null;
  file_path?: string | null;
  file_name?: string | null;
  drive_url?: string | null;
  urutan?: number | null;
  updated_at?: string | null;
}

export interface RawNotulaRow {
  id: number;
  tenant_id: string;
  judul: string;
  tanggal: string;
  waktu: string;
  tempat: string;
  notulis: string;
  jumlah_peserta: number;
  sesi: unknown;
  status: string;
  drive_url?: string | null;
  urutan?: number | null;
  updated_at?: string | null;
}

export interface RawHighlightRow {
  id: number;
  tenant_id: string;
  nilai: string;
  label: string;
  urutan?: number | null;
}

export interface RegionCompletenessFlags {
  absensi: boolean;
  galeri: boolean;
  materi: boolean;
  notula: boolean;
}

export interface RegionMonitoringRow {
  id: string;
  slug: string;
  nama: string;
  kota: string | null;
  isPusat: boolean;
  isActive: boolean;
  createdAt: string | null;
  eventName: string | null;
  pesertaTotal: number;
  pesertaHadirUnik: number;
  kehadiranPct: number;
  totalCheckIn: number;
  walkInCount: number;
  sessionsActive: number;
  sessionsTotal: number;
  lastAttendanceAt: string | null;
  albumCount: number;
  albumPhotoSum: number;
  contributionCount: number;
  materiCount: number;
  materiWithLinkCount: number;
  notulaCount: number;
  notulaFinalCount: number;
  notulaDraftCount: number;
  highlightCount: number;
  completenessFlags: RegionCompletenessFlags;
  completenessScore: number;
  lastActivityAt: string | null;
}

export interface MonitoringGalleryAlbumItem {
  id: number;
  tenantId: string;
  tenantSlug: string;
  tenantNama: string;
  judul: string;
  tanggal: string;
  tanggalIso: string;
  lokasi: string;
  jumlahFoto: number;
  coverUrl: string;
  deskripsi: string;
  driveUrl: string | null;
  updatedAt: string | null;
}

export interface MonitoringGalleryContributionItem {
  id: number;
  tenantId: string;
  tenantSlug: string;
  tenantNama: string;
  uploaderName: string;
  imageUrl: string;
  createdAt: string;
}

export interface MonitoringMateriItem {
  id: number;
  tenantId: string;
  tenantSlug: string;
  tenantNama: string;
  judul: string;
  pemateri: string;
  jabatan: string;
  sesi: string;
  tanggal: string;
  tanggalIso: string;
  waktu: string;
  format: MateriFormat;
  ukuran: string;
  deskripsi: string;
  sourceType: MateriSourceType;
  fileName: string | null;
  driveUrl: string | null;
  updatedAt: string | null;
}

export interface MonitoringNotulaItem {
  id: number;
  tenantId: string;
  tenantSlug: string;
  tenantNama: string;
  judul: string;
  tanggal: string;
  tanggalIso: string;
  waktu: string;
  tempat: string;
  notulis: string;
  jumlahPeserta: number;
  sesi: NotulaSesi[];
  status: "Final" | "Draf";
  driveUrl: string | null;
  updatedAt: string | null;
}

export interface NationalMonitoringOverview {
  regions: RegionMonitoringRow[];
  albums: MonitoringGalleryAlbumItem[];
  contributions: MonitoringGalleryContributionItem[];
  materials: MonitoringMateriItem[];
  minutes: MonitoringNotulaItem[];
}

export interface RegionSessionAttendanceStat {
  id: number;
  nama: string;
  hari: number;
  tanggal: string | null;
  isActive: boolean;
  hadirTerdaftar: number;
  walkIn: number;
  totalHadir: number;
  totalPeserta: number;
  persen: number;
}

export interface RegionParticipantStatus {
  id: string;
  nama: string;
  perwakilanDaerah: string;
  jabatan: string | null;
  hadir: boolean;
  attendedSessionIds: number[];
  lastCheckedInAt: string | null;
}

export interface RegionMonitoringDetail {
  tenant: TenantInfo;
  eventName: string | null;
  venueName: string | null;
  summary: RegionMonitoringRow;
  sessions: RegionSessionAttendanceStat[];
  participants: RegionParticipantStatus[];
  albums: MonitoringGalleryAlbumItem[];
  contributions: MonitoringGalleryContributionItem[];
  materials: MonitoringMateriItem[];
  minutes: MonitoringNotulaItem[];
  highlights: { id: number; nilai: string; label: string }[];
}

export interface NationalMonitoringInput {
  tenants: TenantInfo[];
  eventSettings: RawEventSettingRow[];
  participants: RawParticipantRow[];
  sessions: RawSessionRow[];
  attendances: RawAttendanceRow[];
  albums: RawAlbumRow[];
  contributions: RawContributionRow[];
  materials: RawMateriRow[];
  minutes: RawNotulaRow[];
  highlights: RawHighlightRow[];
}

export interface RegionMonitoringDetailInput {
  tenant: TenantInfo;
  eventSetting: RawEventSettingRow | null;
  participants: RawParticipantRow[];
  sessions: RawSessionRow[];
  attendances: RawAttendanceRow[];
  albums: RawAlbumRow[];
  contributions: RawContributionRow[];
  materials: RawMateriRow[];
  minutes: RawNotulaRow[];
  highlights: RawHighlightRow[];
}

export function normalizeNotulaSesi(raw: unknown): NotulaSesi[] {
  if (!Array.isArray(raw)) return [];
  const out: NotulaSesi[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const tema = typeof obj.tema === "string" ? obj.tema.trim() : "";
    const pengisi = typeof obj.pengisi === "string" ? obj.pengisi.trim() : "";
    const isi = typeof obj.isi === "string" ? obj.isi : "";
    if (!tema && !pengisi && !isi) continue;
    out.push({
      tema: tema || "Sesi Rapat",
      pengisi: pengisi || "-",
      isi,
    });
  }
  return out;
}

function participantDisplayName(p: RawParticipantRow): string {
  return p.nama?.trim() || p.nama_google?.trim() || p.email?.trim() || "Peserta";
}

function participantDaerah(p: RawParticipantRow): string {
  return p.perwakilan_daerah?.trim() || "-";
}

function groupByTenant<T extends { tenant_id: string }>(rows: T[]): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const row of rows) {
    const list = map.get(row.tenant_id);
    if (list) list.push(row);
    else map.set(row.tenant_id, [row]);
  }
  return map;
}

function maxTimestamp(timestamps: (string | null | undefined)[]): string | null {
  let latestMs = -1;
  let latestIso: string | null = null;
  for (const ts of timestamps) {
    if (!ts) continue;
    const ms = Date.parse(ts);
    if (Number.isNaN(ms)) continue;
    if (ms > latestMs) {
      latestMs = ms;
      latestIso = ts;
    }
  }
  return latestIso;
}

function mapAlbumItem(row: RawAlbumRow, tenant: TenantInfo): MonitoringGalleryAlbumItem {
  return {
    id: row.id,
    tenantId: tenant.id,
    tenantSlug: tenant.slug,
    tenantNama: tenant.nama,
    judul: row.judul,
    tanggal: formatTanggal(row.tanggal),
    tanggalIso: row.tanggal,
    lokasi: row.lokasi,
    jumlahFoto: Number(row.jumlah_foto) || 0,
    coverUrl: contentImageUrl(row.cover_path),
    deskripsi: row.deskripsi?.trim() ?? "",
    driveUrl: row.drive_url?.trim() || null,
    updatedAt: row.updated_at ?? null,
  };
}

function mapContributionItem(
  row: RawContributionRow,
  tenant: TenantInfo
): MonitoringGalleryContributionItem {
  return {
    id: row.id,
    tenantId: tenant.id,
    tenantSlug: tenant.slug,
    tenantNama: tenant.nama,
    uploaderName: row.uploader_name,
    imageUrl: contentImageUrl(row.storage_path),
    createdAt: row.created_at,
  };
}

function mapMateriItem(row: RawMateriRow, tenant: TenantInfo): MonitoringMateriItem {
  const rawFmt = String(row.format ?? "").toUpperCase();
  const fmt: MateriFormat =
    rawFmt === "PPT" || rawFmt === "PPTX" || rawFmt === "LINK" ? rawFmt : "PDF";
  const isUpload = row.source_type === "upload" && Boolean(row.file_path?.trim());
  const sourceType: MateriSourceType = isUpload ? "upload" : "link";
  const resolvedUrl = isUpload
    ? materiDownloadUrl(row.file_path, row.file_name)
    : (row.drive_url?.trim() || null);
  return {
    id: row.id,
    tenantId: tenant.id,
    tenantSlug: tenant.slug,
    tenantNama: tenant.nama,
    judul: row.judul,
    pemateri: row.pemateri,
    jabatan: row.jabatan?.trim() ?? "",
    sesi: row.sesi,
    tanggal: formatTanggal(row.tanggal),
    tanggalIso: row.tanggal,
    waktu: row.waktu?.trim() ?? "",
    format: fmt,
    ukuran: row.ukuran?.trim() ?? "",
    deskripsi: row.deskripsi?.trim() ?? "",
    sourceType,
    fileName: isUpload ? (row.file_name?.trim() || null) : null,
    driveUrl: resolvedUrl,
    updatedAt: row.updated_at ?? null,
  };
}

function mapNotulaItem(row: RawNotulaRow, tenant: TenantInfo): MonitoringNotulaItem {
  const status = row.status === "Final" ? "Final" : "Draf";
  return {
    id: row.id,
    tenantId: tenant.id,
    tenantSlug: tenant.slug,
    tenantNama: tenant.nama,
    judul: row.judul,
    tanggal: formatTanggal(row.tanggal),
    tanggalIso: row.tanggal,
    waktu: row.waktu,
    tempat: row.tempat,
    notulis: row.notulis,
    jumlahPeserta: Number(row.jumlah_peserta) || 0,
    sesi: normalizeNotulaSesi(row.sesi),
    status,
    driveUrl: row.drive_url?.trim() || null,
    updatedAt: row.updated_at ?? null,
  };
}

function buildPresenceMatcher(attendances: RawAttendanceRow[]) {
  const guestIds = new Set<string>();
  const keys = new Set<string>();
  for (const att of attendances) {
    if (att.guest_id) guestIds.add(att.guest_id);
    keys.add(personKey(att.nama, att.perwakilan_daerah));
  }
  return (p: RawParticipantRow) =>
    guestIds.has(p.id) ||
    keys.has(personKey(participantDisplayName(p), participantDaerah(p)));
}

export function buildNationalMonitoringOverview(
  input: NationalMonitoringInput
): NationalMonitoringOverview {
  const tenantById = new Map(input.tenants.map((t) => [t.id, t]));
  const eventByTenant = new Map(input.eventSettings.map((e) => [e.tenant_id, e]));
  const participantsByTenant = groupByTenant(input.participants);
  const sessionsByTenant = groupByTenant(input.sessions);
  const attendancesByTenant = groupByTenant(input.attendances);
  const albumsByTenant = groupByTenant(input.albums);
  const contributionsByTenant = groupByTenant(input.contributions);
  const materialsByTenant = groupByTenant(input.materials);
  const minutesByTenant = groupByTenant(input.minutes);
  const highlightsByTenant = groupByTenant(input.highlights);

  const regions: RegionMonitoringRow[] = input.tenants.map((tenant) => {
    const tParticipants = participantsByTenant.get(tenant.id) ?? [];
    const tSessions = sessionsByTenant.get(tenant.id) ?? [];
    const tAttendances = attendancesByTenant.get(tenant.id) ?? [];
    const tAlbums = albumsByTenant.get(tenant.id) ?? [];
    const tContributions = contributionsByTenant.get(tenant.id) ?? [];
    const tMaterials = materialsByTenant.get(tenant.id) ?? [];
    const tMinutes = minutesByTenant.get(tenant.id) ?? [];
    const tHighlights = highlightsByTenant.get(tenant.id) ?? [];
    const tEvent = eventByTenant.get(tenant.id);

    const isPresent = buildPresenceMatcher(tAttendances);
    const pesertaTotal = tParticipants.length;
    const pesertaHadirUnik = tParticipants.filter(isPresent).length;
    const kehadiranPct =
      pesertaTotal > 0 ? Math.min(100, Math.round((pesertaHadirUnik / pesertaTotal) * 100)) : 0;

    const totalCheckIn = tAttendances.length;
    const walkInCount = tAttendances.filter((a) => Boolean(a.is_walk_in)).length;
    const sessionsTotal = tSessions.length;
    const sessionsActive = tSessions.filter((s) => s.is_active !== false).length;
    const lastAttendanceAt = maxTimestamp(tAttendances.map((a) => a.checked_in_at));

    const albumCount = tAlbums.length;
    const albumPhotoSum = tAlbums.reduce((sum, a) => sum + (Number(a.jumlah_foto) || 0), 0);
    const contributionCount = tContributions.length;

    const materiCount = tMaterials.length;
    const materiWithLinkCount = tMaterials.filter((m) =>
      Boolean((m.source_type === "upload" && m.file_path?.trim()) || m.drive_url?.trim()),
    ).length;

    const notulaCount = tMinutes.length;
    const notulaFinalCount = tMinutes.filter((n) => n.status === "Final").length;
    const notulaDraftCount = notulaCount - notulaFinalCount;
    const highlightCount = tHighlights.length;

    const completenessFlags: RegionCompletenessFlags = {
      absensi: pesertaHadirUnik > 0 || totalCheckIn > 0,
      galeri: albumCount > 0 || contributionCount > 0,
      materi: materiCount > 0,
      notula: notulaCount > 0,
    };
    const completenessScore =
      Number(completenessFlags.absensi) +
      Number(completenessFlags.galeri) +
      Number(completenessFlags.materi) +
      Number(completenessFlags.notula);

    const lastActivityAt = maxTimestamp([
      lastAttendanceAt,
      ...tAlbums.map((a) => a.updated_at),
      ...tContributions.map((c) => c.created_at),
      ...tMaterials.map((m) => m.updated_at),
      ...tMinutes.map((n) => n.updated_at),
    ]);

    return {
      id: tenant.id,
      slug: tenant.slug,
      nama: tenant.nama,
      kota: tenant.kota,
      isPusat: tenant.isPusat,
      isActive: tenant.isActive,
      createdAt: tenant.createdAt ?? null,
      eventName: tEvent?.event_name?.trim() || null,
      pesertaTotal,
      pesertaHadirUnik,
      kehadiranPct,
      totalCheckIn,
      walkInCount,
      sessionsActive,
      sessionsTotal,
      lastAttendanceAt,
      albumCount,
      albumPhotoSum,
      contributionCount,
      materiCount,
      materiWithLinkCount,
      notulaCount,
      notulaFinalCount,
      notulaDraftCount,
      highlightCount,
      completenessFlags,
      completenessScore,
      lastActivityAt,
    };
  });

  const albums = input.albums
    .map((row) => {
      const t = tenantById.get(row.tenant_id);
      return t ? mapAlbumItem(row, t) : null;
    })
    .filter((item): item is MonitoringGalleryAlbumItem => item !== null)
    .sort(
      (a, b) =>
        b.tanggalIso.localeCompare(a.tanggalIso) ||
        a.tenantNama.localeCompare(b.tenantNama, "id") ||
        b.id - a.id
    );

  const contributions = input.contributions
    .map((row) => {
      const t = tenantById.get(row.tenant_id);
      return t ? mapContributionItem(row, t) : null;
    })
    .filter((item): item is MonitoringGalleryContributionItem => item !== null)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || b.id - a.id);

  const materials = input.materials
    .map((row) => {
      const t = tenantById.get(row.tenant_id);
      return t ? mapMateriItem(row, t) : null;
    })
    .filter((item): item is MonitoringMateriItem => item !== null)
    .sort(
      (a, b) =>
        b.tanggalIso.localeCompare(a.tanggalIso) ||
        a.tenantNama.localeCompare(b.tenantNama, "id") ||
        b.id - a.id
    );

  const minutes = input.minutes
    .map((row) => {
      const t = tenantById.get(row.tenant_id);
      return t ? mapNotulaItem(row, t) : null;
    })
    .filter((item): item is MonitoringNotulaItem => item !== null)
    .sort(
      (a, b) =>
        b.tanggalIso.localeCompare(a.tanggalIso) ||
        a.tenantNama.localeCompare(b.tenantNama, "id") ||
        b.id - a.id
    );

  return {
    regions,
    albums,
    contributions,
    materials,
    minutes,
  };
}

export function buildRegionMonitoringDetail(
  input: RegionMonitoringDetailInput
): RegionMonitoringDetail {
  const overview = buildNationalMonitoringOverview({
    tenants: [input.tenant],
    eventSettings: input.eventSetting ? [input.eventSetting] : [],
    participants: input.participants,
    sessions: input.sessions,
    attendances: input.attendances,
    albums: input.albums,
    contributions: input.contributions,
    materials: input.materials,
    minutes: input.minutes,
    highlights: input.highlights,
  });

  const summary = overview.regions[0];
  const totalPeserta = input.participants.length;

  const attendancesBySession = new Map<number, RawAttendanceRow[]>();
  for (const att of input.attendances) {
    const list = attendancesBySession.get(att.session_id);
    if (list) list.push(att);
    else attendancesBySession.set(att.session_id, [att]);
  }

  const orderedSessions = [...input.sessions].sort(
    (a, b) => resolveSessionHari(a) - resolveSessionHari(b) || a.id - b.id
  );

  const sessions: RegionSessionAttendanceStat[] = orderedSessions.map((s) => {
    const sAtt = attendancesBySession.get(s.id) ?? [];
    const isPresentInSession = buildPresenceMatcher(sAtt);
    const hadirTerdaftar = input.participants.filter(isPresentInSession).length;
    const walkIn = sAtt.filter((a) => Boolean(a.is_walk_in)).length;
    const totalHadir = sAtt.length;
    const persen =
      totalPeserta > 0 ? Math.min(100, Math.round((hadirTerdaftar / totalPeserta) * 100)) : 0;

    return {
      id: s.id,
      nama: s.nama,
      hari: resolveSessionHari(s),
      tanggal: s.tanggal ?? null,
      isActive: s.is_active !== false,
      hadirTerdaftar,
      walkIn,
      totalHadir,
      totalPeserta,
      persen,
    };
  });

  const attByGuestId = new Map<string, RawAttendanceRow[]>();
  const attByPersonKey = new Map<string, RawAttendanceRow[]>();
  for (const att of input.attendances) {
    if (att.guest_id) {
      const list = attByGuestId.get(att.guest_id);
      if (list) list.push(att);
      else attByGuestId.set(att.guest_id, [att]);
    }
    const key = personKey(att.nama, att.perwakilan_daerah);
    const list = attByPersonKey.get(key);
    if (list) list.push(att);
    else attByPersonKey.set(key, [att]);
  }

  const participants: RegionParticipantStatus[] = input.participants
    .map((p) => {
      const displayName = participantDisplayName(p);
      const daerah = participantDaerah(p);
      const byId = attByGuestId.get(p.id) ?? [];
      const byKey = attByPersonKey.get(personKey(displayName, daerah)) ?? [];
      const seenAttIds = new Set<string>();
      const combined: RawAttendanceRow[] = [];
      for (const item of [...byId, ...byKey]) {
        if (seenAttIds.has(item.id)) continue;
        seenAttIds.add(item.id);
        combined.push(item);
      }

      const attendedSessionIds = Array.from(new Set(combined.map((a) => a.session_id))).sort(
        (a, b) => a - b
      );
      const lastCheckedInAt = maxTimestamp(combined.map((a) => a.checked_in_at));

      return {
        id: p.id,
        nama: displayName,
        perwakilanDaerah: daerah,
        jabatan: p.jabatan?.trim() || null,
        hadir: attendedSessionIds.length > 0,
        attendedSessionIds,
        lastCheckedInAt,
      };
    })
    .sort((a, b) => a.nama.localeCompare(b.nama, "id"));

  const highlights = [...input.highlights]
    .sort((a, b) => (a.urutan ?? 0) - (b.urutan ?? 0) || a.id - b.id)
    .map((h) => ({ id: h.id, nilai: h.nilai, label: h.label }));

  return {
    tenant: input.tenant,
    eventName: input.eventSetting?.event_name?.trim() || null,
    venueName: input.eventSetting?.venue_name?.trim() || null,
    summary,
    sessions,
    participants,
    albums: overview.albums,
    contributions: overview.contributions,
    materials: overview.materials,
    minutes: overview.minutes,
    highlights,
  };
}
