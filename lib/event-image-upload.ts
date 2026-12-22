import "server-only";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { CONTENT_MEDIA_BUCKET, CONTENT_MEDIA_MAX_BYTES, contentImageError } from "@/lib/content/schema";
import { eventImagePath, imageColumns, type EventImage } from "@/lib/event-images";
import type { createAdminClient } from "@/lib/supabase/admin";
import type { TenantInfo } from "@/lib/tenant";

type Db = ReturnType<typeof createAdminClient>;
type ImageChanges = Partial<Record<(typeof imageColumns)[EventImage], string | null>>;

async function prepareImage(file: File, kind: EventImage) {
  const image = sharp(await file.arrayBuffer(), { limitInputPixels: 40_000_000 });
  const { format } = await image.metadata();
  if (`image/${format}` !== file.type) throw new Error("Format gambar tidak cocok.");
  const size = kind === "logo" ? 960 : 512;
  // Dekode, perbaiki orientasi, dan hilangkan metadata pribadi sebelum publikasi.
  return image.autoOrient().resize(size, size, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 92 }).toBuffer();
}

export async function removeEventImages(db: Db, paths: string[]) {
  if (!paths.length) return;
  try {
    const { error } = await db.storage.from(CONTENT_MEDIA_BUCKET).remove(paths);
    if (error) console.warn("Gagal membersihkan gambar acara.", error.message);
  } catch {
    console.warn("Tidak dapat menghubungi penyimpanan gambar acara.");
  }
}

/** Unggah ke nama baru. Hapus file lama hanya setelah pembaruan baris berhasil. */
export async function stageEventImages(db: Db, tenant: TenantInfo, form: FormData) {
  const changes: ImageChanges = {};
  const previous: ImageChanges = {};
  const uploads: { path: string; bytes: Buffer }[] = [];
  const uploaded: string[] = [];
  const replaced: string[] = [];
  const kinds = (Object.keys(imageColumns) as EventImage[]).filter((kind) => form.has(kind));
  if (tenant.isPusat && kinds.includes("logo")) return { error: "Logo BMH Pusat tidak dapat diubah." };

  const { data, error } = await db.from("event_settings")
    .select("logo_id, whatsapp_photo_id").eq("tenant_id", tenant.id).single();
  if (error || !data) return { error: "Gagal memuat gambar. Muat ulang pengaturan." };

  for (const kind of kinds) {
    const column = imageColumns[kind];
    const file = form.get(kind);
    previous[column] = data[column];
    if (data[column]) replaced.push(eventImagePath(tenant.id, kind, data[column]));
    if (file === "reset") {
      changes[column] = null;
      continue;
    }
    const problem = contentImageError(file, CONTENT_MEDIA_MAX_BYTES);
    if (problem || !(file instanceof File)) return { error: problem ?? "Gambar tidak valid." };
    try {
      const bytes = await prepareImage(file, kind);
      if (bytes.length > CONTENT_MEDIA_MAX_BYTES) return { error: "Gambar terlalu besar. Pilih gambar berukuran lebih kecil." };
      const id = randomUUID();
      changes[column] = id;
      uploads.push({ path: eventImagePath(tenant.id, kind, id), bytes });
    } catch {
      return { error: "Gambar tidak dapat dibaca. Pilih file JPG, PNG, atau WebP yang valid." };
    }
  }

  try {
    for (const { path, bytes } of uploads) {
      const result = await db.storage.from(CONTENT_MEDIA_BUCKET).upload(path, bytes, {
        contentType: "image/webp", cacheControl: "31536000", upsert: false,
      });
      if (result.error) throw result.error;
      uploaded.push(path);
    }
  } catch {
    await removeEventImages(db, uploaded);
    return { error: "Gagal mengunggah gambar. Gambar sebelumnya tetap digunakan." };
  }
  return { changes, previous, uploaded, replaced };
}
