import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPusatTenant } from "@/lib/tenant-server";
import {
  CONTENT_TAGS,
  contentTag,
  albumToView,
  kontribusiToView,
  materiToView,
  notulaToView,
  roomToKamar,
  type AlbumKegiatan,
  type AlbumRow,
  type FotoKontributor,
  type KontribusiRow,
  type InfoPenting,
  type InfoRow,
  type KeputusanKunci,
  type Kamar,
  type KontakPanitia,
  type MateriPresentasi,
  type MateriRow,
  type NotulaRapat,
  type NotulaRow,
  type RoomRow,
  type RundownDayView,
  type RundownItemView,
  type RundownPicItem,
} from "@/lib/content/schema";

/**
 * Baca konten untuk halaman publik. Service role (dipanggil server-side, halaman
 * sudah dibatasi ProfileGate); di-cache per tag + tenantId, dibersihkan oleh server action admin.
 */
export const ROOM_SELECT =
  "id, nomor, lantai, kapasitas, urutan, hotel_room_occupants(profile_id, profiles(nama, perwakilan_daerah, avatar_url))";

async function rows<T>(table: string, tenantId: string, select = "*"): Promise<T[]> {
  const { data, error } = await createAdminClient()
    .from(table)
    .select(select)
    .eq("tenant_id", tenantId)
    .order("urutan")
    .order("id");
  if (error) throw new Error(`Gagal memuat ${table}: ${error.message}`);
  return (data ?? []) as T[];
}

async function resolveTenantId(tenantId?: string | null): Promise<string> {
  if (tenantId) return tenantId;
  return (await getPusatTenant()).id;
}

async function getCachedHotelContent(
  tenantId: string
): Promise<{ kamar: Kamar[]; info: InfoPenting[]; kontak: KontakPanitia | null }> {
  "use cache";
  cacheTag(CONTENT_TAGS.hotel, contentTag("hotel", tenantId));
  cacheLife({ stale: 60, revalidate: 300, expire: 3600 });
  const [rooms, info, kontak] = await Promise.all([
    rows<RoomRow>("hotel_rooms", tenantId, ROOM_SELECT),
    rows<InfoRow>("hotel_info_items", tenantId),
    createAdminClient()
      .from("hotel_contact")
      .select("nama, whatsapp")
      .eq("tenant_id", tenantId)
      .maybeSingle(),
  ]);
  return {
    kamar: rooms.map(roomToKamar),
    info: info.map(({ judul, isi }) => ({ judul, isi })),
    kontak: kontak.data ?? null,
  };
}

export async function getHotelContent(
  tenantId?: string | null
): Promise<{ kamar: Kamar[]; info: InfoPenting[]; kontak: KontakPanitia | null }> {
  return getCachedHotelContent(await resolveTenantId(tenantId));
}

async function getCachedAlbumKegiatan(tenantId: string): Promise<AlbumKegiatan[]> {
  "use cache";
  cacheTag(CONTENT_TAGS.galeri, contentTag("galeri", tenantId));
  cacheLife({ stale: 60, revalidate: 300, expire: 3600 });
  return (await rows<AlbumRow>("gallery_albums", tenantId)).map(albumToView);
}

export async function getAlbumKegiatan(tenantId?: string | null): Promise<AlbumKegiatan[]> {
  return getCachedAlbumKegiatan(await resolveTenantId(tenantId));
}

async function getCachedFotoKontributor(tenantId: string): Promise<FotoKontributor[]> {
  "use cache";
  cacheTag(CONTENT_TAGS.kontribusi, contentTag("kontribusi", tenantId));
  cacheLife({ stale: 30, revalidate: 120, expire: 3600 });
  const { data, error } = await createAdminClient()
    .from("gallery_contributions")
    .select("id, uploader_name, storage_path, created_at")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });
  if (error) throw new Error(`Gagal memuat foto kontributor: ${error.message}`);
  return ((data ?? []) as KontribusiRow[]).map(kontribusiToView);
}

/** Foto kontributor, terbaru dulu. Dibersihkan oleh action unggah/hapus. */
export async function getFotoKontributor(tenantId?: string | null): Promise<FotoKontributor[]> {
  return getCachedFotoKontributor(await resolveTenantId(tenantId));
}

async function getCachedMateriPresentasi(tenantId: string): Promise<MateriPresentasi[]> {
  "use cache";
  cacheTag(CONTENT_TAGS.materi, contentTag("materi", tenantId));
  cacheLife({ stale: 60, revalidate: 300, expire: 3600 });
  return (await rows<MateriRow>("presentation_materials", tenantId)).map(materiToView);
}

export async function getMateriPresentasi(tenantId?: string | null): Promise<MateriPresentasi[]> {
  return getCachedMateriPresentasi(await resolveTenantId(tenantId));
}

async function getCachedNotulaRapat(tenantId: string): Promise<NotulaRapat[]> {
  "use cache";
  cacheTag(CONTENT_TAGS.notula, contentTag("notula", tenantId));
  cacheLife({ stale: 60, revalidate: 300, expire: 3600 });
  return (await rows<NotulaRow>("meeting_minutes", tenantId)).map(notulaToView);
}

export async function getNotulaRapat(tenantId?: string | null): Promise<NotulaRapat[]> {
  return getCachedNotulaRapat(await resolveTenantId(tenantId));
}

async function getCachedKeputusanKunci(tenantId: string): Promise<KeputusanKunci[]> {
  "use cache";
  cacheTag(CONTENT_TAGS.notula, contentTag("notula", tenantId));
  cacheLife({ stale: 60, revalidate: 300, expire: 3600 });
  return (
    await rows<KeputusanKunci & { id: number }>(
      "meeting_highlights",
      tenantId,
      "id, nilai, label, urutan"
    )
  ).map(({ nilai, label }) => ({ nilai, label }));
}

export async function getKeputusanKunci(tenantId?: string | null): Promise<KeputusanKunci[]> {
  return getCachedKeputusanKunci(await resolveTenantId(tenantId));
}

interface RundownDayDbRow {
  id: number;
  day_number: number;
  label: string;
  tanggal: string | null;
  urutan: number;
}

interface RundownItemDbRow {
  id: number;
  day_id: number;
  waktu: string;
  judul: string;
  section: string | null;
  note: string | null;
  details: unknown;
  pic: unknown;
  is_core: boolean;
  urutan: number;
}

function mapRundownItem(r: RundownItemDbRow): RundownItemView {
  const details = Array.isArray(r.details)
    ? r.details.filter((d): d is string => typeof d === "string" && d.trim().length > 0)
    : undefined;
  const pic = Array.isArray(r.pic)
    ? r.pic
        .filter((p): p is RundownPicItem => Boolean(p && typeof p === "object" && typeof (p as { name?: unknown }).name === "string"))
        .map((p) => ({ ...(p.role ? { role: p.role } : {}), name: p.name }))
    : undefined;
  return {
    id: r.id,
    dayId: r.day_id,
    time: r.waktu,
    title: r.judul,
    ...(r.section ? { section: r.section } : {}),
    ...(r.note ? { note: r.note } : {}),
    ...(details && details.length > 0 ? { details } : {}),
    ...(pic && pic.length > 0 ? { pic } : {}),
    ...(r.is_core ? { core: true } : {}),
    urutan: r.urutan,
  };
}

async function fetchRundownForTenant(tenantId: string): Promise<RundownDayView[]> {
  const db = createAdminClient();
  const [daysRes, itemsRes] = await Promise.all([
    db
      .from("rundown_days")
      .select("id, day_number, label, tanggal, urutan")
      .eq("tenant_id", tenantId)
      .order("urutan")
      .order("day_number")
      .order("id"),
    db
      .from("rundown_items")
      .select("id, day_id, waktu, judul, section, note, details, pic, is_core, urutan")
      .eq("tenant_id", tenantId)
      .order("urutan")
      .order("id"),
  ]);
  if (daysRes.error) throw new Error(`Gagal memuat rundown_days: ${daysRes.error.message}`);
  if (itemsRes.error) throw new Error(`Gagal memuat rundown_items: ${itemsRes.error.message}`);

  const byDay = new Map<number, RundownItemView[]>();
  for (const row of (itemsRes.data ?? []) as RundownItemDbRow[]) {
    const list = byDay.get(row.day_id) ?? [];
    list.push(mapRundownItem(row));
    byDay.set(row.day_id, list);
  }

  return ((daysRes.data ?? []) as RundownDayDbRow[]).map((d) => ({
    id: d.id,
    dayNumber: d.day_number,
    label: d.label,
    tanggal: d.tanggal,
    urutan: d.urutan,
    items: byDay.get(d.id) ?? [],
  }));
}

async function getCachedRundownDays(tenantId: string): Promise<RundownDayView[]> {
  "use cache";
  cacheTag(CONTENT_TAGS.rundown, contentTag("rundown", tenantId));
  cacheLife({ stale: 60, revalidate: 300, expire: 3600 });
  return fetchRundownForTenant(tenantId);
}

/** Rundown acara ter-cache per tenant. */
export async function getRundownDays(tenantId?: string | null): Promise<RundownDayView[]> {
  return getCachedRundownDays(await resolveTenantId(tenantId));
}

/** Baca rundown untuk halaman admin tanpa cache. */
export async function readAdminRundown(tenantId: string): Promise<RundownDayView[]> {
  return fetchRundownForTenant(tenantId);
}

/** Untuk halaman admin (tanpa cache). */
export const readAdminRows = rows;
