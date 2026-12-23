import "server-only";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { CONTENT_MEDIA_BUCKET, CONTENT_MEDIA_MAX_BYTES, contentImageError } from "@/lib/content/schema";
import { hotelHeroColumns, hotelHeroImagePath, type HotelHeroSlot } from "@/lib/hotel-hero-images";
import type { createAdminClient } from "@/lib/supabase/admin";
import type { TenantInfo } from "@/lib/tenant";

type Db = ReturnType<typeof createAdminClient>;
type HeroImageChanges = Partial<Record<(typeof hotelHeroColumns)[HotelHeroSlot], string | null>>;

async function prepareHotelHeroImage(file: File, slot: HotelHeroSlot) {
  const image = sharp(await file.arrayBuffer(), { limitInputPixels: 40_000_000 });
  const { format } = await image.metadata();
  if (`image/${format}` !== file.type) throw new Error("Format gambar tidak cocok.");
  const size = slot === "primary" ? 1200 : 640;
  // Dekode, perbaiki orientasi, dan hilangkan metadata pribadi sebelum publikasi.
  return image
    .autoOrient()
    .resize(size, size, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 88 })
    .toBuffer();
}

export async function removeHotelHeroImages(db: Db, paths: string[]) {
  if (!paths.length) return;
  try {
    const { error } = await db.storage.from(CONTENT_MEDIA_BUCKET).remove(paths);
    if (error) console.warn("Gagal membersihkan gambar hero kamar hotel.", error.message);
  } catch {
    console.warn("Tidak dapat menghubungi penyimpanan gambar hero kamar hotel.");
  }
}

export type StageHotelHeroResult =
  | { error: string }
  | {
      changes: HeroImageChanges;
      previous: HeroImageChanges;
      uploaded: string[];
      replaced: string[];
    };

/** Unggah gambar hero kamar hotel ke nama UUID baru. Hapus file lama hanya setelah pembaruan DB berhasil. */
export async function stageHotelHeroImages(
  db: Db,
  tenant: TenantInfo,
  form: FormData,
): Promise<StageHotelHeroResult> {
  const changes: HeroImageChanges = {};
  const previous: HeroImageChanges = {};
  const uploads: { path: string; bytes: Buffer }[] = [];
  const uploaded: string[] = [];
  const replaced: string[] = [];
  const slots = (Object.keys(hotelHeroColumns) as HotelHeroSlot[]).filter((slot) => form.has(slot));
  if (slots.length === 0) return { error: "Tidak ada perubahan gambar untuk disimpan." };

  const { data: existing, error: readErr } = await db
    .from("site_content_settings")
    .select("hotel_hero_primary_id, hotel_hero_secondary_id")
    .eq("tenant_id", tenant.id)
    .maybeSingle();
  if (readErr) return { error: "Gagal memuat gambar hero kamar hotel. Muat ulang halaman." };

  let current = existing as {
    hotel_hero_primary_id: string | null;
    hotel_hero_secondary_id: string | null;
  } | null;

  if (!current) {
    const { error: seedErr } = await db.from("site_content_settings").upsert(
      {
        tenant_id: tenant.id,
        dresscode_note: "Songkok Nasional di setiap sesi",
        facility_title: "Fasilitas Hotel",
        explore_title: tenant.isPusat ? "Jelajah Sekitar Blok M" : "Jelajah Sekitar",
        explore_subtitle: tenant.isPusat ? "Blok M, Jakarta Selatan" : "",
        show_jam_ramai: tenant.isPusat,
      },
      { onConflict: "tenant_id", ignoreDuplicates: true },
    );
    if (seedErr) return { error: "Gagal menyiapkan pengaturan gambar hero kamar hotel." };
    current = { hotel_hero_primary_id: null, hotel_hero_secondary_id: null };
  }

  for (const slot of slots) {
    const column = hotelHeroColumns[slot];
    const file = form.get(slot);
    previous[column] = current[column] ?? null;
    if (current[column]) replaced.push(hotelHeroImagePath(tenant.id, slot, current[column]));
    if (file === "reset") {
      changes[column] = null;
      continue;
    }
    const problem = contentImageError(file, CONTENT_MEDIA_MAX_BYTES);
    if (problem || !(file instanceof File)) return { error: problem ?? "Gambar tidak valid." };
    try {
      const bytes = await prepareHotelHeroImage(file, slot);
      if (bytes.length > CONTENT_MEDIA_MAX_BYTES) {
        return { error: "Gambar terlalu besar. Pilih gambar berukuran lebih kecil." };
      }
      const id = randomUUID();
      changes[column] = id;
      uploads.push({ path: hotelHeroImagePath(tenant.id, slot, id), bytes });
    } catch {
      return { error: "Gambar tidak dapat dibaca. Pilih file JPG, PNG, atau WebP yang valid." };
    }
  }

  try {
    for (const { path, bytes } of uploads) {
      const result = await db.storage.from(CONTENT_MEDIA_BUCKET).upload(path, bytes, {
        contentType: "image/webp",
        cacheControl: "31536000",
        upsert: false,
      });
      if (result.error) throw result.error;
      uploaded.push(path);
    }
  } catch {
    await removeHotelHeroImages(db, uploaded);
    return { error: "Gagal mengunggah gambar. Gambar sebelumnya tetap digunakan." };
  }
  return { changes, previous, uploaded, replaced };
}
