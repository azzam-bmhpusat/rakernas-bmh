import { z } from "zod";
import { avatarPublicUrl } from "@/lib/avatar";

/** Konten dinamis (migrasi 0022): tipe tampilan, skema input admin, dan mapper baris DB. */

export const CONTENT_TAGS = {
  hotel: "content-hotel",
  galeri: "content-galeri",
  materi: "content-materi",
  notula: "content-notula",
  kontribusi: "content-kontribusi",
  rundown: "content-rundown",
  dresscode: "content-dresscode",
  fasilitas: "content-fasilitas",
} as const;

export function contentTag(key: keyof typeof CONTENT_TAGS, tenantId: string): string {
  return `${CONTENT_TAGS[key]}:${tenantId}`;
}

/** Prefix objek foto kontributor di bucket CONTENT_BUCKET. */
export const KONTRIBUSI_PREFIX = "kontribusi";

export const CONTENT_BUCKET = "konten";
export const CONTENT_MEDIA_BUCKET = "konten-media";
export const MATERI_BUCKET = "materi-presentasi";
export const CONTENT_IMAGE_MAX_BYTES = 2 * 1024 * 1024;
export const CONTENT_MEDIA_MAX_BYTES = 1 * 1024 * 1024;
export const CONTENT_IMAGE_MIME = ["image/jpeg", "image/png", "image/webp"] as const;
export const MATERI_FILE_MAX_BYTES = 50 * 1024 * 1024;
export const MATERI_FILE_ACCEPT =
  ".pdf,.ppt,.pptx,application/pdf,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation";

export type MateriSourceType = "upload" | "link";
export type MateriFileFormat = "PDF" | "PPT" | "PPTX";
export type MateriFormat = MateriFileFormat | "LINK";

export const MATERI_FILE_SPECS: Record<
  "pdf" | "ppt" | "pptx",
  { ext: "pdf" | "ppt" | "pptx"; format: MateriFileFormat; mime: string }
> = {
  pdf: { ext: "pdf", format: "PDF", mime: "application/pdf" },
  ppt: { ext: "ppt", format: "PPT", mime: "application/vnd.ms-powerpoint" },
  pptx: {
    ext: "pptx",
    format: "PPTX",
    mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  },
};

// ---- Tipe tampilan (dipakai komponen halaman publik) ----
export type Penghuni = { id: string; nama: string; wilayah: string; avatarUrl: string | null };
export type Kamar = { nomor: string; lantai: number; penghuni: Penghuni[] };
export type InfoPenting = { judul: string; isi: string };
export type KontakPanitia = { nama: string; whatsapp: string };
export type AlbumKegiatan = {
  judul: string; tanggal: string; tanggalIso: string; lokasi: string; jumlahFoto: number;
  cover: string; deskripsi: string; driveUrl: string | null;
};
export type MateriPresentasi = {
  id: number;
  judul: string; pemateri: string; jabatan: string; sesi: string; tanggal: string; tanggalIso: string; waktu: string;
  format: MateriFormat; ukuran: string; deskripsi: string;
  sourceType: MateriSourceType; fileName: string | null;
  fileUrl: string | null; downloadUrl: string | null; previewUrl: string | null;
  driveUrl: string | null;
};
export type KeputusanKunci = { nilai: string; label: string };
export type FotoKontributor = { id: number; url: string; uploaderName: string; createdAt: string };
/** Satu sesi/narasumber dalam notula rapat (kolom jsonb meeting_minutes.sesi). */
export type NotulaSesi = { tema: string; pengisi: string; isi: string };
export type NotulaRapat = {
  judul: string; tanggal: string; tanggalIso: string; waktu: string; tempat: string; notulis: string;
  jumlahPeserta: number; sesi: NotulaSesi[]; status: "Final" | "Draf"; driveUrl: string | null;
};
export type RundownPicItem = { role?: string; name: string };
export type RundownItemView = {
  id: number;
  dayId: number;
  time: string;
  title: string;
  section?: string;
  note?: string;
  details?: string[];
  pic?: RundownPicItem[];
  core?: boolean;
  urutan: number;
};
export type RundownDayView = {
  id: number;
  dayNumber: number;
  label: string;
  tanggal: string | null;
  urutan: number;
  items: RundownItemView[];
};
export type SiteContentSettings = {
  dresscodeNote: string;
  facilityTitle: string;
  exploreTitle: string;
  exploreSubtitle: string;
  showJamRamai: boolean;
};
export type DresscodeItemView = {
  src: string;
  alt: string;
  day: string;
  desc: string;
};
export type VenueGalleryItemView = {
  src: string;
  caption: string;
  credit?: string;
  description?: string;
  mapsQuery?: string;
  highlights?: string[];
};

// ---- Baris DB ----
export type RoomRow = {
  id: number; nomor: string; lantai: number; kapasitas: number; urutan: number;
  hotel_room_occupants: {
    profile_id: string;
    profiles: { nama: string | null; perwakilan_daerah: string | null; avatar_url: string | null } | null;
  }[];
};
export type InfoRow = { id: number; judul: string; isi: string; urutan: number };
export type KontribusiRow = { id: number; uploader_name: string; storage_path: string; created_at: string };
export type AlbumRow = {
  id: number; judul: string; tanggal: string; lokasi: string; jumlah_foto: number; cover_path: string;
  deskripsi: string; drive_url: string | null; urutan: number;
};
export type MateriRow = {
  id: number; judul: string; pemateri: string; jabatan: string; sesi: string; tanggal: string; waktu: string;
  format: MateriFormat; ukuran: string; deskripsi: string;
  source_type?: MateriSourceType | null; file_path?: string | null; file_name?: string | null;
  drive_url: string | null; urutan: number;
};
export type NotulaRow = {
  id: number; judul: string; tanggal: string; waktu: string; tempat: string; notulis: string;
  jumlah_peserta: number; sesi: NotulaSesi[]; status: "Final" | "Draf"; drive_url: string | null; urutan: number;
};
export type SiteContentSettingsRow = {
  tenant_id: string;
  dresscode_note: string;
  facility_title: string;
  explore_title: string;
  explore_subtitle: string;
  show_jam_ramai: boolean;
};
export type DresscodeRow = {
  id: number;
  day_label: string;
  description: string;
  image_path: string;
  urutan: number;
};
export type FacilityRow = {
  id: number;
  caption: string;
  description: string;
  image_path: string;
  credit: string;
  urutan: number;
};
export type ExploreRow = {
  id: number;
  caption: string;
  description: string;
  image_path: string;
  maps_query: string;
  highlights: string[];
  credit: string;
  urutan: number;
};

/** '2027-02-15' -> 'Senin, 15 Februari 2027' (sama dengan teks dummy sebelumnya). */
export function formatTanggal(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
  }).format(d);
}

/** image_path: path lokal '/…' atau URL penuh dipakai apa adanya; objek storage mengarah ke bucket 'konten-media' atau 'konten'. */
export function contentImageUrl(path: string, base = process.env.NEXT_PUBLIC_SUPABASE_URL): string {
  if (path.startsWith("/") || /^https?:\/\//i.test(path) || !base) return path;
  const cleanBase = base.replace(/\/+$/, "");
  if (path.startsWith(`${CONTENT_MEDIA_BUCKET}/`)) {
    return `${cleanBase}/storage/v1/object/public/${path}`;
  }
  return `${cleanBase}/storage/v1/object/public/${CONTENT_BUCKET}/${path}`;
}

export function contentImageError(file: unknown, maxBytes = CONTENT_IMAGE_MAX_BYTES): string | null {
  if (!(file instanceof File) || file.size === 0) return "Pilih gambar terlebih dahulu.";
  if (!(CONTENT_IMAGE_MIME as readonly string[]).includes(file.type)) return "Format gambar harus JPG, PNG, atau WebP.";
  if (file.size > maxBytes) {
    const maxMb = maxBytes <= 1024 * 1024 ? "1 MB" : "2 MB";
    return `Ukuran gambar maksimal ${maxMb}.`;
  }
  return null;
}

export function detectMateriFileMeta(
  fileName: string,
  mimeType?: string | null,
): { ext: "pdf" | "ppt" | "pptx"; format: MateriFileFormat; mime: string } | null {
  const clean = fileName.trim().toLowerCase();
  const dotIdx = clean.lastIndexOf(".");
  const ext = dotIdx >= 0 ? clean.slice(dotIdx + 1) : "";
  if (ext === "pdf" || ext === "ppt" || ext === "pptx") {
    return MATERI_FILE_SPECS[ext];
  }
  const mime = (mimeType ?? "").trim().toLowerCase();
  if (mime === MATERI_FILE_SPECS.pdf.mime) return MATERI_FILE_SPECS.pdf;
  if (mime === MATERI_FILE_SPECS.ppt.mime) return MATERI_FILE_SPECS.ppt;
  if (mime === MATERI_FILE_SPECS.pptx.mime) return MATERI_FILE_SPECS.pptx;
  return null;
}

export function sanitizeMateriFileName(name: string): string {
  const base = name.replace(/[\\/]+/g, " ").replace(/[\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim();
  return base.slice(0, 255);
}

export function formatFileSizeId(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  const mb = bytes / (1024 * 1024);
  const formatted = mb >= 10 ? mb.toFixed(1).replace(/\.0$/, "") : mb.toFixed(1);
  return `${formatted.replace(".", ",")} MB`;
}

export function materiFileError(file: { name?: string; size?: number; type?: string } | null | undefined): string | null {
  if (!file || !file.size || file.size <= 0) return "Pilih file materi terlebih dahulu.";
  if (!detectMateriFileMeta(file.name ?? "", file.type)) {
    return "Format file harus PDF, PPT, atau PPTX.";
  }
  if (file.size > MATERI_FILE_MAX_BYTES) {
    return "Ukuran file materi maksimal 50 MB.";
  }
  return null;
}

export function materiFileUrl(
  filePath: string | null | undefined,
  base = process.env.NEXT_PUBLIC_SUPABASE_URL,
): string | null {
  const clean = filePath?.trim();
  if (!clean) return null;
  if (clean.startsWith("/") || /^https?:\/\//i.test(clean)) return clean;
  if (!base) return null;
  const cleanBase = base.replace(/\/+$/, "");
  const cleanKey = clean.replace(/^\/+/, "");
  return `${cleanBase}/storage/v1/object/public/${MATERI_BUCKET}/${cleanKey}`;
}

export function materiDownloadUrl(
  filePath: string | null | undefined,
  fileName?: string | null,
  base = process.env.NEXT_PUBLIC_SUPABASE_URL,
): string | null {
  const url = materiFileUrl(filePath, base);
  if (!url) return null;
  const cleanName = fileName ? sanitizeMateriFileName(fileName) : "";
  return cleanName ? `${url}?download=${encodeURIComponent(cleanName)}` : `${url}?download=`;
}

export function materiPreviewUrl(
  filePath: string | null | undefined,
  format: MateriFormat,
  base = process.env.NEXT_PUBLIC_SUPABASE_URL,
): string | null {
  const url = materiFileUrl(filePath, base);
  if (!url) return null;
  if (format === "PPT" || format === "PPTX") {
    return `https://view.officeapps.live.com/op/view.aspx?src=${encodeURIComponent(url)}`;
  }
  return url;
}

export function linkHostLabel(url: string | null | undefined): string {
  if (!url) return "";
  try {
    return new URL(url).hostname.replace(/^www\./i, "");
  } catch {
    return "";
  }
}

export const roomToKamar = (r: RoomRow): Kamar => ({
  nomor: r.nomor,
  lantai: r.lantai,
  penghuni: r.hotel_room_occupants
    .map(({ profile_id, profiles }) => ({
      id: profile_id,
      nama: profiles?.nama?.trim() || "Peserta",
      wilayah: profiles?.perwakilan_daerah?.trim() || "-",
      avatarUrl: avatarPublicUrl(profiles?.avatar_url),
    }))
    .sort((a, b) => a.nama.localeCompare(b.nama, "id")),
});
export const albumToView = (r: AlbumRow): AlbumKegiatan => ({
  judul: r.judul, tanggal: formatTanggal(r.tanggal), tanggalIso: r.tanggal, lokasi: r.lokasi, jumlahFoto: r.jumlah_foto,
  cover: contentImageUrl(r.cover_path), deskripsi: r.deskripsi, driveUrl: r.drive_url,
});
export const kontribusiToView = (r: KontribusiRow): FotoKontributor => ({
  id: r.id, url: contentImageUrl(r.storage_path), uploaderName: r.uploader_name, createdAt: r.created_at,
});
export const materiToView = (r: MateriRow): MateriPresentasi => {
  const isUpload = r.source_type === "upload" && Boolean(r.file_path?.trim());
  const sourceType: MateriSourceType = isUpload ? "upload" : "link";
  const fileUrl = isUpload ? materiFileUrl(r.file_path) : null;
  const downloadUrl = isUpload ? materiDownloadUrl(r.file_path, r.file_name) : (r.drive_url ?? null);
  const previewUrl = isUpload ? materiPreviewUrl(r.file_path, r.format) : (r.drive_url ?? null);
  return {
    id: r.id,
    judul: r.judul,
    pemateri: r.pemateri,
    jabatan: r.jabatan,
    sesi: r.sesi,
    tanggal: formatTanggal(r.tanggal),
    tanggalIso: r.tanggal,
    waktu: r.waktu ?? "",
    format: r.format,
    ukuran: r.ukuran,
    deskripsi: r.deskripsi,
    sourceType,
    fileName: isUpload ? (r.file_name ?? null) : null,
    fileUrl,
    downloadUrl,
    previewUrl,
    driveUrl: isUpload ? downloadUrl : (r.drive_url ?? null),
  };
};
export const notulaToView = (r: NotulaRow): NotulaRapat => ({
  judul: r.judul, tanggal: formatTanggal(r.tanggal), tanggalIso: r.tanggal, waktu: r.waktu, tempat: r.tempat,
  notulis: r.notulis, jumlahPeserta: r.jumlah_peserta, sesi: r.sesi ?? [], status: r.status, driveUrl: r.drive_url,
});
export const dresscodeToView = (r: DresscodeRow): DresscodeItemView => ({
  src: contentImageUrl(r.image_path),
  alt: `Dress code ${r.day_label}: ${r.description}`,
  day: r.day_label,
  desc: r.description,
});
export const facilityToView = (r: FacilityRow): VenueGalleryItemView => ({
  src: contentImageUrl(r.image_path),
  caption: r.caption,
  ...(r.description ? { description: r.description } : {}),
  ...(r.credit ? { credit: r.credit } : {}),
});
export const exploreToView = (r: ExploreRow): VenueGalleryItemView => ({
  src: contentImageUrl(r.image_path),
  caption: r.caption,
  ...(r.credit ? { credit: r.credit } : {}),
  ...(r.description ? { description: r.description } : {}),
  ...(r.maps_query ? { mapsQuery: r.maps_query } : {}),
  ...(Array.isArray(r.highlights) && r.highlights.length > 0 ? { highlights: r.highlights } : {}),
});

// ---- Skema input admin ----
const text = (label: string, max = 200) =>
  z.string().trim().min(1, `${label} wajib diisi.`).max(max, `${label} maksimal ${max} karakter.`);
const optText = (max: number) => z.string().trim().max(max, `Maksimal ${max} karakter.`);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid.")
  .refine((v) => !Number.isNaN(new Date(`${v}T00:00:00Z`).getTime()), "Tanggal tidak valid.");
const int = (label: string, min: number, max: number) => z.coerce.number({ error: `${label} harus angka.` })
  .int(`${label} harus bilangan bulat.`).min(min, `${label} minimal ${min}.`).max(max, `${label} maksimal ${max}.`);
const httpsUrl = z.string().trim().max(2048).refine((v) => {
  try { const u = new URL(v); return u.protocol === "https:" && Boolean(u.hostname); } catch { return false; }
}, "Gunakan URL HTTPS yang valid.");
const webUrl = z.string().trim().max(2048).refine((v) => {
  try {
    const u = new URL(v);
    return (u.protocol === "https:" || u.protocol === "http:") && Boolean(u.hostname);
  } catch {
    return false;
  }
}, "Gunakan URL yang valid (diawali https:// atau http://).");
/** Link tombol card: kosong -> null (tombol nonaktif), selain itu wajib HTTPS. */
const optionalLink = z.string().trim().transform((v) => v || null).pipe(httpsUrl.nullable());
const linesArray = z
  .string()
  .default("")
  .transform((v) =>
    v
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0),
  )
  .pipe(z.array(z.string().max(120, "Setiap poin maksimal 120 karakter.")).max(20, "Maksimal 20 poin."));

export const idSchema = z.coerce.number().int().positive();

export const roomSchema = z.object({
  nomor: text("Nomor kamar", 20),
  lantai: int("Lantai", 0, 200),
  kapasitas: int("Kapasitas", 1, 6),
});
export const occupantsSchema = z.object({
  roomId: idSchema,
  profileIds: z.array(z.uuid()).max(6),
});
export const infoSchema = z.object({ judul: text("Judul"), isi: text("Isi", 2000) });
export const contactSchema = z.object({
  nama: text("Nama kontak", 100),
  whatsapp: z.string().trim().transform((v) => v.replace(/\D/g, "").replace(/^0/, "62"))
    .pipe(z.string().regex(/^\d{8,16}$/, "Nomor WhatsApp tidak valid.")),
});
export const albumSchema = z.object({
  judul: text("Judul"), tanggal: isoDate, lokasi: text("Lokasi"), jumlahFoto: int("Jumlah foto", 0, 100000),
  deskripsi: optText(2000), driveUrl: optionalLink,
});
export const materiSchema = z
  .object({
    judul: text("Judul"),
    pemateri: text("Pemateri"),
    jabatan: optText(200),
    sesi: text("Sesi", 100),
    tanggal: isoDate,
    waktu: optText(20),
    deskripsi: optText(2000),
    sourceType: z.enum(["upload", "link"]).default("upload"),
    filePath: optText(500).optional().default(""),
    fileName: optText(255).optional().default(""),
    ukuran: optText(20).optional().default(""),
    driveUrl: optText(2048).optional().default(""),
  })
  .transform((data, ctx) => {
    if (data.sourceType === "upload") {
      const cleanPath = data.filePath.trim();
      if (!cleanPath || cleanPath.includes("..") || cleanPath.includes("\\")) {
        ctx.addIssue({
          code: "custom",
          path: ["filePath"],
          message: "Unggah file materi PDF, PPT, atau PPTX terlebih dahulu.",
        });
        return z.NEVER;
      }
      const meta = detectMateriFileMeta(cleanPath);
      if (!meta) {
        ctx.addIssue({
          code: "custom",
          path: ["filePath"],
          message: "Format file materi harus PDF, PPT, atau PPTX.",
        });
        return z.NEVER;
      }
      const cleanName = sanitizeMateriFileName(data.fileName) || null;
      return {
        judul: data.judul,
        pemateri: data.pemateri,
        jabatan: data.jabatan,
        sesi: data.sesi,
        tanggal: data.tanggal,
        waktu: data.waktu,
        deskripsi: data.deskripsi,
        sourceType: "upload" as const,
        filePath: cleanPath,
        fileName: cleanName,
        format: meta.format,
        ukuran: data.ukuran,
        driveUrl: null,
      };
    }

    const rawLink = data.driveUrl.trim();
    if (!rawLink) {
      ctx.addIssue({
        code: "custom",
        path: ["driveUrl"],
        message: "Link materi wajib diisi.",
      });
      return z.NEVER;
    }
    const checkedLink = webUrl.safeParse(rawLink);
    if (!checkedLink.success) {
      ctx.addIssue({
        code: "custom",
        path: ["driveUrl"],
        message: checkedLink.error.issues[0]?.message ?? "Gunakan URL yang valid.",
      });
      return z.NEVER;
    }
    return {
      judul: data.judul,
      pemateri: data.pemateri,
      jabatan: data.jabatan,
      sesi: data.sesi,
      tanggal: data.tanggal,
      waktu: data.waktu,
      deskripsi: data.deskripsi,
      sourceType: "link" as const,
      filePath: null,
      fileName: null,
      format: "LINK" as const,
      ukuran: "",
      driveUrl: checkedLink.data,
    };
  });
export const notulaSchema = z.object({
  judul: text("Judul"), tanggal: isoDate, waktu: text("Waktu", 50), tempat: text("Tempat"),
  notulis: text("Notulis"), jumlahPeserta: int("Jumlah peserta", 0, 100000),
  sesi: z.string().default("[]").transform((v, ctx) => {
    try { return JSON.parse(v || "[]") as unknown; } catch {
      ctx.addIssue({ code: "custom", message: "Data sesi tidak valid." });
      return z.NEVER;
    }
  }).pipe(z.array(z.object({
    tema: text("Tema"),
    pengisi: text("Narasumber"),
    isi: optText(5000),
  }), { error: "Data sesi tidak valid." }).max(50, "Maksimal 50 sesi.")),
  status: z.enum(["Final", "Draf"], { error: "Pilih status." }), driveUrl: optionalLink,
});

export const highlightSchema = z.object({ nilai: text("Nilai", 20), label: text("Keterangan") });

export const dresscodeSchema = z.object({
  dayLabel: text("Label hari / judul", 80),
  description: text("Deskripsi busana", 1000),
});

export const facilitySchema = z.object({
  caption: text("Nama fasilitas", 120),
  description: optText(1000),
  credit: optText(200),
});

export const exploreSchema = z.object({
  caption: text("Nama tempat", 160),
  description: optText(2000),
  mapsQuery: optText(300),
  highlights: linesArray,
  credit: optText(200),
});

export const dresscodeNoteSettingsSchema = z.object({
  dresscodeNote: optText(200),
});

export const facilitySettingsSchema = z.object({
  facilityTitle: text("Judul bagian fasilitas", 120),
});

export const exploreSettingsSchema = z.object({
  exploreTitle: text("Judul bagian jelajah", 120),
  exploreSubtitle: optText(200),
  showJamRamai: z.boolean(),
});

export const rundownDaySchema = z.object({
  id: idSchema.optional().nullable(),
  dayNumber: int("Nomor hari", 1, 30),
  label: text("Label hari", 80),
  tanggal: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null))
    .pipe(isoDate.nullable()),
});

export const rundownPicItemSchema = z.object({
  role: optText(60).optional().nullable().transform((v) => v || undefined),
  name: text("Nama PIC / Narasumber", 160),
});

export const rundownItemSchema = z.object({
  id: idSchema.optional().nullable(),
  dayId: idSchema,
  waktu: text("Waktu", 60),
  judul: text("Judul agenda", 300),
  section: optText(120).optional().nullable().transform((v) => v || null),
  note: optText(300).optional().nullable().transform((v) => v || null),
  details: z.array(text("Detail agenda", 300)).max(30, "Maksimal 30 sub-poin.").default([]),
  pic: z.array(rundownPicItemSchema).max(20, "Maksimal 20 penanggung jawab.").default([]),
  isCore: z.boolean().default(false),
});

export type FieldErrors = Record<string, string>;
export type ContentResult = { success: true } | { success: false; error: string; fieldErrors?: FieldErrors };

export function fieldErrorsOf(issues: readonly { path: PropertyKey[]; message: string }[]): FieldErrors {
  const out: FieldErrors = {};
  for (const i of issues) { const k = String(i.path[0] ?? "form"); out[k] ??= i.message; }
  return out;
}
