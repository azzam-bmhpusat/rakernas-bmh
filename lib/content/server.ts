import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPusatTenant } from "@/lib/tenant-server";
import { DRESSCODE_DATA, JAKARTA_EXPLORE_GALLERY, LOCATION_DATA } from "@/content/rakernas";
import { hotelHeroImageUrls, type HotelHeroImages } from "@/lib/hotel-hero-images";
import {
  CONTENT_TAGS,
  contentTag,
  albumToView,
  dresscodeToView,
  exploreToView,
  facilityToView,
  kontribusiToView,
  materiToView,
  notulaToView,
  roomToKamar,
  type AlbumKegiatan,
  type AlbumRow,
  type DresscodeItemView,
  type DresscodeRow,
  type ExploreRow,
  type FacilityRow,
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
  type SiteContentSettings,
  type SiteContentSettingsRow,
  type VenueGalleryItemView,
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

function isMissingColumnOrTableError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  return (
    isMissingTableError(error) ||
    error.code === "42703" ||
    error.code === "PGRST204" ||
    /column .* does not exist/i.test(error.message ?? "")
  );
}

async function fetchHotelHeroImages(tenantId: string): Promise<HotelHeroImages> {
  const { data, error } = await createAdminClient()
    .from("site_content_settings")
    .select("tenant_id, hotel_hero_primary_id, hotel_hero_secondary_id")
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (isMissingColumnOrTableError(error)) return {};
  if (error) throw new Error(`Gagal memuat gambar hero kamar hotel: ${error.message}`);
  return hotelHeroImageUrls(
    (data ?? null) as {
      tenant_id: string;
      hotel_hero_primary_id: string | null;
      hotel_hero_secondary_id: string | null;
    } | null,
  );
}

/** Baca gambar hero kamar hotel untuk halaman admin (tanpa cache). */
export async function readAdminHotelHeroImages(tenantId: string): Promise<HotelHeroImages> {
  return fetchHotelHeroImages(tenantId);
}

async function getCachedHotelContent(
  tenantId: string
): Promise<{ kamar: Kamar[]; info: InfoPenting[]; kontak: KontakPanitia | null; heroImages: HotelHeroImages }> {
  "use cache";
  cacheTag(CONTENT_TAGS.hotel, contentTag("hotel", tenantId));
  cacheLife({ stale: 60, revalidate: 300, expire: 3600 });
  const [rooms, info, kontak, heroImages] = await Promise.all([
    rows<RoomRow>("hotel_rooms", tenantId, ROOM_SELECT),
    rows<InfoRow>("hotel_info_items", tenantId),
    createAdminClient()
      .from("hotel_contact")
      .select("nama, whatsapp")
      .eq("tenant_id", tenantId)
      .maybeSingle(),
    fetchHotelHeroImages(tenantId),
  ]);
  return {
    kamar: rooms.map(roomToKamar),
    info: info.map(({ judul, isi }) => ({ judul, isi })),
    kontak: kontak.data ?? null,
    heroImages,
  };
}

export async function getHotelContent(
  tenantId?: string | null
): Promise<{ kamar: Kamar[]; info: InfoPenting[]; kontak: KontakPanitia | null; heroImages: HotelHeroImages }> {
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

const DEFAULT_SETTINGS_PUSAT: SiteContentSettings = {
  dresscodeNote: "Songkok Nasional di setiap sesi",
  facilityTitle: "Fasilitas Hotel",
  exploreTitle: "Jelajah Sekitar Blok M",
  exploreSubtitle: "Blok M, Jakarta Selatan",
  showJamRamai: true,
};

const DEFAULT_SETTINGS_DAERAH: SiteContentSettings = {
  dresscodeNote: "Songkok Nasional di setiap sesi",
  facilityTitle: "Fasilitas Hotel",
  exploreTitle: "Jelajah Sekitar",
  exploreSubtitle: "",
  showJamRamai: false,
};

function isMissingTableError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    /does not exist|Could not find the table/i.test(error.message ?? "")
  );
}

function mapSiteSettings(row: SiteContentSettingsRow | null, isPusat: boolean): SiteContentSettings {
  const defaults = isPusat ? DEFAULT_SETTINGS_PUSAT : DEFAULT_SETTINGS_DAERAH;
  if (!row) return defaults;
  return {
    dresscodeNote: row.dresscode_note ?? defaults.dresscodeNote,
    facilityTitle: row.facility_title?.trim() || defaults.facilityTitle,
    exploreTitle: row.explore_title?.trim() || defaults.exploreTitle,
    exploreSubtitle: row.explore_subtitle ?? defaults.exploreSubtitle,
    showJamRamai: Boolean(row.show_jam_ramai),
  };
}

async function fetchDresscodeData(
  tenantId: string,
  isPusat: boolean,
): Promise<{ settings: SiteContentSettings; rows: DresscodeRow[]; migrationMissing: boolean }> {
  const db = createAdminClient();
  const [settingsRes, itemsRes] = await Promise.all([
    db
      .from("site_content_settings")
      .select("tenant_id, dresscode_note, facility_title, explore_title, explore_subtitle, show_jam_ramai")
      .eq("tenant_id", tenantId)
      .maybeSingle(),
    db
      .from("dresscode_items")
      .select("id, day_label, description, image_path, urutan")
      .eq("tenant_id", tenantId)
      .order("urutan")
      .order("id"),
  ]);

  if (isMissingTableError(settingsRes.error) || isMissingTableError(itemsRes.error)) {
    return {
      settings: isPusat ? DEFAULT_SETTINGS_PUSAT : DEFAULT_SETTINGS_DAERAH,
      rows: isPusat
        ? DRESSCODE_DATA.map((d, i) => ({
            id: i + 1,
            day_label: d.day,
            description: d.desc,
            image_path: d.src,
            urutan: i + 1,
          }))
        : [],
      migrationMissing: true,
    };
  }
  if (settingsRes.error) throw new Error(`Gagal memuat site_content_settings: ${settingsRes.error.message}`);
  if (itemsRes.error) throw new Error(`Gagal memuat dresscode_items: ${itemsRes.error.message}`);

  return {
    settings: mapSiteSettings((settingsRes.data ?? null) as SiteContentSettingsRow | null, isPusat),
    rows: (itemsRes.data ?? []) as DresscodeRow[],
    migrationMissing: false,
  };
}

async function getCachedDresscodeContent(
  tenantId: string,
  isPusat: boolean,
): Promise<{ note: string; items: DresscodeItemView[] }> {
  "use cache";
  cacheTag(CONTENT_TAGS.dresscode, contentTag("dresscode", tenantId));
  cacheLife({ stale: 60, revalidate: 300, expire: 3600 });
  const data = await fetchDresscodeData(tenantId, isPusat);
  return {
    note: data.settings.dresscodeNote,
    items: data.rows.map(dresscodeToView),
  };
}

export async function getDresscodeContent(
  tenantId?: string | null,
): Promise<{ note: string; items: DresscodeItemView[] }> {
  const pusatId = (await getPusatTenant()).id;
  const resolved = tenantId ?? pusatId;
  return getCachedDresscodeContent(resolved, resolved === pusatId);
}

export async function readAdminDresscode(tenantId: string, isPusat: boolean) {
  return fetchDresscodeData(tenantId, isPusat);
}

async function fetchVenueShowcaseData(
  tenantId: string,
  isPusat: boolean,
): Promise<{
  settings: SiteContentSettings;
  facilities: FacilityRow[];
  exploreItems: ExploreRow[];
  migrationMissing: boolean;
}> {
  const db = createAdminClient();
  const [settingsRes, facilityRes, exploreRes] = await Promise.all([
    db
      .from("site_content_settings")
      .select("tenant_id, dresscode_note, facility_title, explore_title, explore_subtitle, show_jam_ramai")
      .eq("tenant_id", tenantId)
      .maybeSingle(),
    db
      .from("facility_items")
      .select("id, caption, description, image_path, credit, urutan")
      .eq("tenant_id", tenantId)
      .order("urutan")
      .order("id"),
    db
      .from("explore_items")
      .select("id, caption, description, image_path, maps_query, highlights, credit, urutan")
      .eq("tenant_id", tenantId)
      .order("urutan")
      .order("id"),
  ]);

  if (
    isMissingTableError(settingsRes.error) ||
    isMissingTableError(facilityRes.error) ||
    isMissingTableError(exploreRes.error)
  ) {
    return {
      settings: isPusat ? DEFAULT_SETTINGS_PUSAT : DEFAULT_SETTINGS_DAERAH,
      facilities: isPusat
        ? LOCATION_DATA.gallery.map((g, i) => ({
            id: i + 1,
            caption: g.caption,
            description: g.description ?? "",
            image_path: g.src,
            credit: g.credit ?? "",
            urutan: i + 1,
          }))
        : [],
      exploreItems: isPusat
        ? JAKARTA_EXPLORE_GALLERY.map((g, i) => ({
            id: i + 1,
            caption: g.caption,
            description: g.description ?? "",
            image_path: g.src,
            maps_query: g.mapsQuery ?? "",
            highlights: g.highlights ?? [],
            credit: g.credit ?? "",
            urutan: i + 1,
          }))
        : [],
      migrationMissing: true,
    };
  }
  if (settingsRes.error) throw new Error(`Gagal memuat site_content_settings: ${settingsRes.error.message}`);
  if (facilityRes.error) throw new Error(`Gagal memuat facility_items: ${facilityRes.error.message}`);
  if (exploreRes.error) throw new Error(`Gagal memuat explore_items: ${exploreRes.error.message}`);

  return {
    settings: mapSiteSettings((settingsRes.data ?? null) as SiteContentSettingsRow | null, isPusat),
    facilities: (facilityRes.data ?? []) as FacilityRow[],
    exploreItems: (exploreRes.data ?? []) as ExploreRow[],
    migrationMissing: false,
  };
}

async function getCachedVenueShowcaseContent(
  tenantId: string,
  isPusat: boolean,
): Promise<{
  facilityTitle: string;
  facilities: VenueGalleryItemView[];
  exploreTitle: string;
  exploreSubtitle: string;
  showJamRamai: boolean;
  exploreItems: VenueGalleryItemView[];
}> {
  "use cache";
  cacheTag(CONTENT_TAGS.fasilitas, contentTag("fasilitas", tenantId));
  cacheLife({ stale: 60, revalidate: 300, expire: 3600 });
  const data = await fetchVenueShowcaseData(tenantId, isPusat);
  return {
    facilityTitle: data.settings.facilityTitle,
    facilities: data.facilities.map(facilityToView),
    exploreTitle: data.settings.exploreTitle,
    exploreSubtitle: data.settings.exploreSubtitle,
    showJamRamai: data.settings.showJamRamai,
    exploreItems: data.exploreItems.map(exploreToView),
  };
}

export async function getVenueShowcaseContent(tenantId?: string | null) {
  const pusatId = (await getPusatTenant()).id;
  const resolved = tenantId ?? pusatId;
  return getCachedVenueShowcaseContent(resolved, resolved === pusatId);
}

export async function readAdminVenueShowcase(tenantId: string, isPusat: boolean) {
  return fetchVenueShowcaseData(tenantId, isPusat);
}
