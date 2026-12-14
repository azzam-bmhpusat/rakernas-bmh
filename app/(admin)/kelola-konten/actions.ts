"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath, updateTag } from "next/cache";
import type { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAdminContext } from "@/lib/auth/admin-context";
import { tenantHomePath } from "@/lib/tenant";
import { nextUrutan } from "@/lib/content/next-urutan";
import { toSnake, type ContentKind } from "@/lib/content/admin-config";
import {
  CONTENT_BUCKET,
  CONTENT_IMAGE_MAX_BYTES,
  CONTENT_MEDIA_BUCKET,
  CONTENT_MEDIA_MAX_BYTES,
  CONTENT_TAGS,
  contentTag,
  albumSchema,
  contactSchema,
  contentImageError,
  dresscodeNoteSettingsSchema,
  dresscodeSchema,
  exploreSchema,
  exploreSettingsSchema,
  facilitySchema,
  facilitySettingsSchema,
  fieldErrorsOf,
  idSchema,
  highlightSchema,
  infoSchema,
  materiSchema,
  notulaSchema,
  occupantsSchema,
  roomSchema,
  type ContentResult,
} from "@/lib/content/schema";

const DENIED: ContentResult = { success: false, error: "Sesi admin berakhir. Silakan login ulang sebagai admin." };

type KindImageConfig = {
  bucket: string;
  maxBytes: number;
  tenantScoped?: boolean;
  formKey: string;
  column: string;
  folder: string;
  requiredMessage: string;
};

const KINDS: Record<
  ContentKind,
  {
    table: string;
    schema: z.ZodType<Record<string, unknown>>;
    tagKey: keyof typeof CONTENT_TAGS;
    paths: string[];
    image?: KindImageConfig;
  }
> = {
  room: { table: "hotel_rooms", schema: roomSchema, tagKey: "hotel", paths: ["/informasi-kamar-hotel", "/kelola-konten/kamar-hotel"] },
  info: { table: "hotel_info_items", schema: infoSchema, tagKey: "hotel", paths: ["/informasi-kamar-hotel", "/kelola-konten/kamar-hotel"] },
  album: {
    table: "gallery_albums",
    schema: albumSchema,
    tagKey: "galeri",
    paths: ["/publikasi/foto-galeri-kegiatan", "/kelola-konten/foto-galeri"],
    image: { bucket: CONTENT_BUCKET, maxBytes: CONTENT_IMAGE_MAX_BYTES, formKey: "cover", column: "cover_path", folder: "galeri", requiredMessage: "Foto sampul wajib diunggah." },
  },
  materi: { table: "presentation_materials", schema: materiSchema, tagKey: "materi", paths: ["/publikasi/materi-presentasi-rakernas", "/kelola-konten/materi-presentasi"] },
  notula: { table: "meeting_minutes", schema: notulaSchema, tagKey: "notula", paths: ["/publikasi/notula-rapat", "/kelola-konten/notula-rapat"] },
  highlight: { table: "meeting_highlights", schema: highlightSchema, tagKey: "notula", paths: ["/publikasi/notula-rapat", "/kelola-konten/notula-rapat"] },
  dresscode: {
    table: "dresscode_items",
    schema: dresscodeSchema,
    tagKey: "dresscode",
    paths: ["/kelola-konten/dress-code"],
    image: { bucket: CONTENT_MEDIA_BUCKET, maxBytes: CONTENT_MEDIA_MAX_BYTES, tenantScoped: true, formKey: "image", column: "image_path", folder: "dress-code", requiredMessage: "Foto busana wajib diunggah." },
  },
  facility: {
    table: "facility_items",
    schema: facilitySchema,
    tagKey: "fasilitas",
    paths: ["/kelola-konten/fasilitas"],
    image: { bucket: CONTENT_MEDIA_BUCKET, maxBytes: CONTENT_MEDIA_MAX_BYTES, tenantScoped: true, formKey: "image", column: "image_path", folder: "fasilitas", requiredMessage: "Foto fasilitas wajib diunggah." },
  },
  explore: {
    table: "explore_items",
    schema: exploreSchema,
    tagKey: "fasilitas",
    paths: ["/kelola-konten/fasilitas"],
    image: { bucket: CONTENT_MEDIA_BUCKET, maxBytes: CONTENT_MEDIA_MAX_BYTES, tenantScoped: true, formKey: "image", column: "image_path", folder: "jelajah-sekitar", requiredMessage: "Foto tempat wajib diunggah." },
  },
};

async function removeStorageImage(db: ReturnType<typeof createAdminClient>, storedPath: string | null | undefined) {
  if (!storedPath || storedPath.startsWith("/") || /^https?:\/\//i.test(storedPath)) return;
  if (storedPath.startsWith(`${CONTENT_MEDIA_BUCKET}/`)) {
    await db.storage.from(CONTENT_MEDIA_BUCKET).remove([storedPath.slice(CONTENT_MEDIA_BUCKET.length + 1)]);
    return;
  }
  await db.storage.from(CONTENT_BUCKET).remove([storedPath]);
}

function refresh(tagKey: keyof typeof CONTENT_TAGS, tenantId: string, isPusat: boolean, paths: string[]) {
  updateTag(contentTag(tagKey, tenantId));
  if (isPusat) updateTag(CONTENT_TAGS[tagKey]);
  for (const p of paths) revalidatePath(p);
}

/** Pesan galat Postgres -> bahasa pengguna (trigger kamar memakai pesan sendiri). */
function dbError(error: { code?: string; message: string }): string {
  if (error.code === "23505") return "Data dengan nilai tersebut sudah ada (misalnya nomor kamar duplikat).";
  if (error.code === "23514" && /Penghuni|penuh|Kapasitas/i.test(error.message)) return error.message;
  if (error.code === "23514") return "Data tidak memenuhi aturan validasi.";
  if (error.code === "42P01" || error.code === "PGRST205" || /does not exist|Could not find the table/i.test(error.message)) {
    return "Tabel belum tersedia di database. Jalankan migrasi SQL terbaru terlebih dahulu.";
  }
  return "Gagal menyimpan ke database. Coba lagi.";
}

/** Tambah (id kosong) atau ubah satu baris konten pada tenant aktif. */
export async function saveContent(kind: ContentKind, formData: FormData): Promise<ContentResult> {
  const ctx = await getAdminContext();
  if (!ctx) return DENIED;
  const activeTenant = ctx.activeTenant ?? ctx.ownTenant;

  const cfg = KINDS[kind];
  if (!cfg) return { success: false, error: "Jenis konten tidak dikenal." };

  const raw = Object.fromEntries([...formData.entries()].filter(([, v]) => typeof v === "string"));
  const idRaw = raw.id;
  delete raw.id;
  const parsed = cfg.schema.safeParse(raw);
  if (!parsed.success) return { success: false, error: "Periksa kembali isian form.", fieldErrors: fieldErrorsOf(parsed.error.issues) };

  const id = idRaw ? idSchema.safeParse(idRaw) : null;
  if (id && !id.success) return { success: false, error: "ID tidak valid." };

  const db = createAdminClient();
  const values: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(parsed.data)) values[toSnake(k)] = v;

  let oldImagePath: string | null = null;
  let uploadedStoredPath: string | null = null;
  if (cfg.image) {
    const imgCfg = cfg.image;
    const file = formData.get(imgCfg.formKey);
    const hasFile = file instanceof File && file.size > 0;
    if (!hasFile && !id) {
      return { success: false, error: "Periksa kembali isian form.", fieldErrors: { [imgCfg.formKey]: imgCfg.requiredMessage } };
    }
    if (hasFile) {
      const fileError = contentImageError(file, imgCfg.maxBytes);
      if (fileError) return { success: false, error: fileError, fieldErrors: { [imgCfg.formKey]: fileError } };
      const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
      const objectKey = imgCfg.tenantScoped
        ? `${activeTenant.slug}/${imgCfg.folder}/${randomUUID()}.${ext}`
        : `${imgCfg.folder}/${randomUUID()}.${ext}`;
      const up = await db.storage.from(imgCfg.bucket).upload(objectKey, file, {
        contentType: file.type,
        cacheControl: "31536000",
        upsert: false,
      });
      if (up.error) return { success: false, error: "Gagal mengunggah gambar." };
      const storedPath = imgCfg.bucket === CONTENT_MEDIA_BUCKET ? `${CONTENT_MEDIA_BUCKET}/${objectKey}` : objectKey;
      uploadedStoredPath = storedPath;
      values[imgCfg.column] = storedPath;
      if (id) {
        const { data } = await db
          .from(cfg.table)
          .select(imgCfg.column)
          .eq("id", id.data)
          .eq("tenant_id", activeTenant.id)
          .maybeSingle();
        oldImagePath = ((data as Record<string, unknown> | null)?.[imgCfg.column] as string | undefined) ?? null;
      }
    }
  }

  const { error } = id
    ? await db.from(cfg.table).update(values).eq("id", id.data).eq("tenant_id", activeTenant.id)
    : await db
        .from(cfg.table)
        .insert({ ...values, tenant_id: activeTenant.id, urutan: await nextUrutan(db, cfg.table, activeTenant.id) });
  if (error) {
    await removeStorageImage(db, uploadedStoredPath);
    return { success: false, error: dbError(error) };
  }
  await removeStorageImage(db, oldImagePath);

  const homePath = tenantHomePath(activeTenant.slug);
  refresh(cfg.tagKey, activeTenant.id, activeTenant.isPusat, [...cfg.paths, homePath]);
  return { success: true };
}

export async function deleteContent(kind: ContentKind, rawId: unknown): Promise<ContentResult> {
  const ctx = await getAdminContext();
  if (!ctx) return DENIED;
  const activeTenant = ctx.activeTenant ?? ctx.ownTenant;

  const cfg = KINDS[kind];
  const id = idSchema.safeParse(rawId);
  if (!cfg || !id.success) return { success: false, error: "Data tidak valid." };

  const db = createAdminClient();
  const { data, error } = await db
    .from(cfg.table)
    .delete()
    .eq("id", id.data)
    .eq("tenant_id", activeTenant.id)
    .select("*")
    .maybeSingle();
  if (error) return { success: false, error: dbError(error) };
  if (!data) return { success: false, error: "Data tidak ditemukan di wilayah ini." };
  const imageCol = cfg.image?.column;
  const oldImg = imageCol ? ((data as Record<string, unknown>)[imageCol] as string | undefined) : undefined;
  await removeStorageImage(db, oldImg);

  const homePath = tenantHomePath(activeTenant.slug);
  refresh(cfg.tagKey, activeTenant.id, activeTenant.isPusat, [...cfg.paths, homePath]);
  return { success: true };
}

/** Ganti seluruh penghuni satu kamar (harus dalam tenant yang sama; dicek juga oleh trigger DB). */
export async function setRoomOccupants(input: { roomId: number; profileIds: string[] }): Promise<ContentResult> {
  const ctx = await getAdminContext();
  if (!ctx) return DENIED;
  const activeTenant = ctx.activeTenant ?? ctx.ownTenant;

  const parsed = occupantsSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "Data penghuni tidak valid." };
  const { roomId, profileIds } = parsed.data;
  const unique = [...new Set(profileIds)];

  const db = createAdminClient();
  const { data: room } = await db
    .from("hotel_rooms")
    .select("id, kapasitas, tenant_id")
    .eq("id", roomId)
    .eq("tenant_id", activeTenant.id)
    .maybeSingle();
  if (!room) return { success: false, error: "Kamar tidak ditemukan." };
  if (unique.length > room.kapasitas) return { success: false, error: `Kamar hanya muat ${room.kapasitas} penghuni.` };

  if (unique.length) {
    const { data: ok } = await db
      .from("profiles")
      .select("id")
      .in("id", unique)
      .eq("tenant_id", activeTenant.id)
      .neq("role", "user")
      .not("nama", "is", null);
    if ((ok ?? []).length !== unique.length) {
      return { success: false, error: "Penghuni harus akun non-user di wilayah yang sama dan sudah punya nama." };
    }
    const { data: taken } = await db
      .from("hotel_room_occupants")
      .select("profile_id")
      .in("profile_id", unique)
      .neq("room_id", roomId);
    if ((taken ?? []).length) {
      return { success: false, error: "Ada peserta yang sudah menempati kamar lain. Lepaskan dulu dari kamar tersebut." };
    }
  }

  const del = await db.from("hotel_room_occupants").delete().eq("room_id", roomId);
  if (del.error) return { success: false, error: dbError(del.error) };
  if (unique.length) {
    const ins = await db.from("hotel_room_occupants").insert(unique.map((profile_id) => ({ room_id: roomId, profile_id })));
    if (ins.error) return { success: false, error: dbError(ins.error) };
  }

  refresh("hotel", activeTenant.id, activeTenant.isPusat, KINDS.room.paths);
  return { success: true };
}

export async function saveHotelContact(formData: FormData): Promise<ContentResult> {
  const ctx = await getAdminContext();
  if (!ctx) return DENIED;
  const activeTenant = ctx.activeTenant ?? ctx.ownTenant;

  const parsed = contactSchema.safeParse({
    nama: formData.get("nama") ?? "",
    whatsapp: formData.get("whatsapp") ?? "",
  });
  if (!parsed.success) {
    return { success: false, error: "Periksa kembali isian form.", fieldErrors: fieldErrorsOf(parsed.error.issues) };
  }

  const db = createAdminClient();
  const { error } = await db
    .from("hotel_contact")
    .upsert({ tenant_id: activeTenant.id, ...parsed.data }, { onConflict: "tenant_id" });
  if (error) return { success: false, error: dbError(error) };

  refresh("hotel", activeTenant.id, activeTenant.isPusat, KINDS.room.paths);
  return { success: true };
}

/** Simpan pengaturan judul/catatan Dress Code, Fasilitas, atau Jelajah Sekitar per bagian. */
export async function saveSiteContentSectionSettings(
  section: "dresscode" | "facility" | "explore",
  formData: FormData,
): Promise<ContentResult> {
  const ctx = await getAdminContext();
  if (!ctx) return DENIED;
  const activeTenant = ctx.activeTenant ?? ctx.ownTenant;

  let patch: Record<string, unknown>;
  let tagKey: keyof typeof CONTENT_TAGS;
  let adminPath: string;

  if (section === "dresscode") {
    const parsed = dresscodeNoteSettingsSchema.safeParse({
      dresscodeNote: formData.get("dresscodeNote") ?? "",
    });
    if (!parsed.success) {
      return { success: false, error: "Periksa kembali catatan Dress Code.", fieldErrors: fieldErrorsOf(parsed.error.issues) };
    }
    patch = { dresscode_note: parsed.data.dresscodeNote };
    tagKey = "dresscode";
    adminPath = "/kelola-konten/dress-code";
  } else if (section === "facility") {
    const parsed = facilitySettingsSchema.safeParse({
      facilityTitle: formData.get("facilityTitle") ?? "",
    });
    if (!parsed.success) {
      return { success: false, error: "Judul bagian fasilitas wajib diisi.", fieldErrors: fieldErrorsOf(parsed.error.issues) };
    }
    patch = { facility_title: parsed.data.facilityTitle };
    tagKey = "fasilitas";
    adminPath = "/kelola-konten/fasilitas";
  } else {
    const parsed = exploreSettingsSchema.safeParse({
      exploreTitle: formData.get("exploreTitle") ?? "",
      exploreSubtitle: formData.get("exploreSubtitle") ?? "",
      showJamRamai: formData.get("showJamRamai") === "on" || formData.get("showJamRamai") === "true",
    });
    if (!parsed.success) {
      return { success: false, error: "Periksa kembali pengaturan Jelajah Sekitar.", fieldErrors: fieldErrorsOf(parsed.error.issues) };
    }
    patch = {
      explore_title: parsed.data.exploreTitle,
      explore_subtitle: parsed.data.exploreSubtitle,
      show_jam_ramai: parsed.data.showJamRamai,
    };
    tagKey = "fasilitas";
    adminPath = "/kelola-konten/fasilitas";
  }

  const db = createAdminClient();
  const { data: existing, error: selErr } = await db
    .from("site_content_settings")
    .select("tenant_id")
    .eq("tenant_id", activeTenant.id)
    .maybeSingle();
  if (selErr) return { success: false, error: dbError(selErr) };

  const defaults = activeTenant.isPusat
    ? {
        dresscode_note: "Songkok Nasional di setiap sesi",
        facility_title: "Fasilitas Hotel",
        explore_title: "Jelajah Sekitar Blok M",
        explore_subtitle: "Blok M, Jakarta Selatan",
        show_jam_ramai: true,
      }
    : {
        dresscode_note: "Songkok Nasional di setiap sesi",
        facility_title: "Fasilitas Hotel",
        explore_title: "Jelajah Sekitar",
        explore_subtitle: "",
        show_jam_ramai: false,
      };

  const { error } = existing
    ? await db.from("site_content_settings").update(patch).eq("tenant_id", activeTenant.id)
    : await db.from("site_content_settings").insert({ tenant_id: activeTenant.id, ...defaults, ...patch });

  if (error) return { success: false, error: dbError(error) };

  refresh(tagKey, activeTenant.id, activeTenant.isPusat, [adminPath, tenantHomePath(activeTenant.slug)]);
  return { success: true };
}
