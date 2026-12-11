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

/** Untuk halaman admin (tanpa cache). */
export const readAdminRows = rows;
