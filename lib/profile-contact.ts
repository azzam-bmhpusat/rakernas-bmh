import { z } from "zod";
import { normalizeString } from "./normalize";
import { MODE_KEHADIRAN, UKURAN_BAJU } from "./participant-options";
import { emailSchema } from "./user-schema";

/** Zona waktu acara: WIB (UTC+7). */
const WIB_OFFSET = "+07:00";

/** Nomor WhatsApp: "0812-3456 7890" / "+62 812..." -> "081234567890" / "+62812...". */
export function normalizeWhatsapp(raw: string): string {
  const trimmed = raw.trim();
  const plus = trimmed.startsWith("+") ? "+" : "";
  return plus + trimmed.replace(/\D/g, "");
}

/** Nilai `datetime-local` ("2026-11-20T14:00") sebagai waktu WIB -> ISO UTC. null bila kosong/tidak valid. */
export function wibLocalToIso(value: string | null | undefined): string | null {
  const v = (value ?? "").trim();
  if (!v) return null;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)) return null;
  const date = new Date(`${v}:00${WIB_OFFSET}`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** ISO -> nilai `datetime-local` dalam WIB, untuk mengisi form. */
export function isoToWibLocal(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const shifted = new Date(date.getTime() + 7 * 3600 * 1000);
  return shifted.toISOString().slice(0, 16);
}

/** "Jumat, 20 November 2026, 14.00 WIB". */
export function formatArrival(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const day = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
  const time = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
    .format(date)
    .replace(":", ".");
  return `${day}, ${time} WIB`;
}

const WIB_PARTS = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  weekday: "long",
  day: "numeric",
  month: "numeric",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Bagian tanggal & jam dalam WIB; null bila kosong/tidak valid. */
function wibParts(iso: string | null | undefined): Record<string, string> | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return Object.fromEntries(WIB_PARTS.formatToParts(date).map((p) => [p.type, p.value]));
}

/** "Senin, 7-12-2026, 08.11 WIB". */
export function formatArrivalShort(iso: string | null | undefined): string | null {
  const p = wibParts(iso);
  if (!p) return null;
  return `${p.weekday}, ${Number(p.day)}-${Number(p.month)}-${p.year}, ${p.hour}.${p.minute} WIB`;
}

/** Tanggal WIB "2026-12-07", untuk mengelompokkan kedatangan per hari. */
export function arrivalDateKey(iso: string | null | undefined): string | null {
  const p = wibParts(iso);
  if (!p) return null;
  return `${p.year}-${p.month.padStart(2, "0")}-${p.day.padStart(2, "0")}`;
}

export const profileContactSchema = z.object({
  no_whatsapp: z
    .string()
    .transform((v) => (v.trim() ? normalizeWhatsapp(v) : null))
    .pipe(
      z
        .string()
        .regex(/^\+?[0-9]{8,15}$/, "No WhatsApp harus 8–15 digit (contoh: 081234567890)")
        .nullable()
    ),
  rencana_kedatangan: z
    .string()
    .transform((v, ctx) => {
      if (!v.trim()) return null;
      const iso = wibLocalToIso(v);
      if (!iso) {
        ctx.addIssue({ code: "custom", message: "Tanggal dan jam kedatangan tidak valid" });
        return z.NEVER;
      }
      return iso;
    }),
});

export type ProfileContactInput = z.input<typeof profileContactSchema>;

function requiredText(label: string, min: number, max: number) {
  return z
    .string({ error: `${label} wajib diisi` })
    .transform((v) => normalizeString(v))
    .pipe(
      z
        .string()
        .min(1, `${label} wajib diisi`)
        .min(min, `${label} minimal ${min} karakter`)
        .max(max, `${label} maksimal ${max} karakter`)
    );
}

/** Field profil yang bisa diedit user (tanpa aturan ukuran baju; lihat withShirtRule). */
const profileFields = profileContactSchema.extend({
  email: emailSchema,
  nama: requiredText("Nama", 2, 100),
  perwakilan_daerah: requiredText("Perwakilan daerah", 2, 100),
  jabatan: requiredText("Jabatan", 2, 100),
  ukuran_baju: z
    .string()
    .optional()
    .transform((v) => v?.trim() || null)
    .pipe(z.enum(UKURAN_BAJU, { error: "Ukuran baju tidak valid" }).nullable()),
  no_whatsapp: profileContactSchema.shape.no_whatsapp.pipe(
    z.string({ error: "No WhatsApp wajib diisi" })
  ),
  /** Wajib hanya untuk peserta offline (lihat withOfflineRules). */
  rencana_kedatangan: profileContactSchema.shape.rencana_kedatangan,
  keterangan_kehadiran: z.enum(MODE_KEHADIRAN, { error: "Keterangan kehadiran wajib dipilih" }),
});

const requiredArrival = profileContactSchema.shape.rencana_kedatangan.pipe(
  z.string({ error: "Rencana kedatangan wajib diisi" })
);

/** Ukuran baju & rencana kedatangan hanya untuk peserta offline (wajib); peserta online disimpan null. */
function withOfflineRules<
  T extends z.ZodType<{ ukuran_baju: string | null; rencana_kedatangan: string | null; keterangan_kehadiran: string }>,
>(schema: T) {
  return schema
    .refine((d) => d.keterangan_kehadiran !== "offline" || d.rencana_kedatangan !== null, {
      message: "Rencana kedatangan wajib diisi",
      path: ["rencana_kedatangan"],
    })
    .refine((d) => d.keterangan_kehadiran !== "offline" || d.ukuran_baju !== null, {
      message: "Ukuran baju wajib dipilih",
      path: ["ukuran_baju"],
    })
    .transform((d) => (d.keterangan_kehadiran === "offline" ? d : { ...d, ukuran_baju: null, rencana_kedatangan: null }));
}

/** Seluruh data profil yang bisa diedit user (email, data peserta, kontak, rencana kedatangan). */
export const profileSchema = withOfflineRules(profileFields);

/**
 * Data yang boleh diubah peserta sendiri di /profile. Email (akun login) dan jabatan
 * dikunci: hanya admin yang mengubahnya lewat Manajemen User.
 */
export const selfProfileSchema = withOfflineRules(profileFields.omit({ email: true, jabatan: true }));

/** Satu-satunya data yang masih boleh diubah peserta setelah profilnya lengkap (dikunci). */
export const arrivalSchema = z.object({ rencana_kedatangan: requiredArrival });

/** Profil peserta yang sudah lengkap dikunci di /profile (tampilan dan server). */
export const PROFILE_LOCKED_MESSAGE = "Profil Anda sudah lengkap dan dikunci.";

/** Data yang diisi lewat halaman publik /form: semua field wajib, termasuk jabatan (email, nama, dan perwakilan daerah dikunci; hanya admin yang mengubah). Ukuran baju hanya untuk peserta offline. */
export const participantFormSchema = withOfflineRules(
  profileFields.omit({ email: true, nama: true, perwakilan_daerah: true })
);

/** Teks opsional: kosong -> null; selain itu dinormalkan dan dibatasi panjangnya. */
function optionalText(label: string, min: number, max: number) {
  return z
    .string()
    .transform((v) => normalizeString(v) || null)
    .pipe(
      z
        .string()
        .min(min, `${label} minimal ${min} karakter`)
        .max(max, `${label} maksimal ${max} karakter`)
        .nullable()
    );
}

function optionalEnum<T extends readonly [string, ...string[]]>(values: T, message: string) {
  return z
    .string()
    .transform((v) => v.trim() || null)
    .pipe(z.enum(values, { error: message }).nullable());
}

/**
 * Data profil yang diisi admin dari Manajemen User. Semua field opsional (kosong -> null),
 * karena admin bisa membuat akun sebelum peserta melengkapi datanya lewat /profile.
 */
export const adminProfileSchema = z.object({
  nama: optionalText("Nama", 2, 100),
  perwakilan_daerah: optionalText("Perwakilan daerah", 2, 100),
  jabatan: optionalText("Jabatan", 2, 100),
  kategori: optionalText("Kategori", 1, 100),
  ukuran_baju: optionalEnum(UKURAN_BAJU, "Ukuran baju tidak valid"),
  no_whatsapp: profileContactSchema.shape.no_whatsapp,
  rencana_kedatangan: profileContactSchema.shape.rencana_kedatangan,
  keterangan_kehadiran: optionalEnum(MODE_KEHADIRAN, "Keterangan kehadiran tidak valid"),
});

export const ADMIN_PROFILE_FIELDS = Object.keys(adminProfileSchema.shape) as (keyof typeof adminProfileSchema.shape)[];

export type AdminProfileInput = z.input<typeof adminProfileSchema>;

/** Link chat WhatsApp: 0812... -> https://wa.me/62812... ; null bila nomor kosong. */
export function whatsappLink(no: string | null | undefined): string | null {
  const digits = (no ?? "").replace(/\D/g, "");
  if (!digits) return null;
  return `https://wa.me/${digits.startsWith("0") ? `62${digits.slice(1)}` : digits}`;
}

export type ProfileInput = z.input<typeof profileFields>;

/** Kolom profiles yang diperiksa isProfileComplete (untuk .select). */
export const PROFILE_COMPLETE_COLUMNS =
  "nama, perwakilan_daerah, jabatan, ukuran_baju, no_whatsapp, rencana_kedatangan, keterangan_kehadiran";

/** Field peserta yang harus terisi agar profil dianggap lengkap (ukuran baju hanya untuk peserta offline). */
export const PROFILE_COMPLETE_FIELDS = [
  "nama",
  "perwakilan_daerah",
  "jabatan",
  "ukuran_baju",
  "no_whatsapp",
  "rencana_kedatangan",
  "keterangan_kehadiran",
] as const;

type CompletenessInput = Partial<Record<(typeof PROFILE_COMPLETE_FIELDS)[number], string | null>> | null | undefined;

export type ProfileStatus = "complete" | "progress" | "empty";

export const PROFILE_STATUS_LABEL: Record<ProfileStatus, string> = {
  complete: "Complete",
  progress: "Progress",
  empty: "Kosong",
};

/** Kelengkapan profil: jumlah field terisi dan statusnya (kosong / sebagian / lengkap). */
export function profileStatus(p: CompletenessInput): { status: ProfileStatus; filled: number; total: number } {
  // Ukuran baju & rencana kedatangan hanya untuk peserta offline.
  const online = p?.keterangan_kehadiran === "online";
  const fields = PROFILE_COMPLETE_FIELDS.filter((k) => !online || (k !== "ukuran_baju" && k !== "rencana_kedatangan"));
  const total = fields.length;
  const filled = p
    ? fields.filter((k) => {
        const v = p[k];
        return typeof v === "string" && v.trim().length > 0;
      }).length
    : 0;
  return { status: filled === total ? "complete" : filled === 0 ? "empty" : "progress", filled, total };
}

/** Profil dianggap lengkap bila seluruh field peserta terisi. */
export function isProfileComplete(p: CompletenessInput): boolean {
  return profileStatus(p).status === "complete";
}

/** Hanya path internal yang boleh dipakai untuk ?next= (cegah open redirect). */
export function safeNextPath(next: string | null | undefined, fallback = "/profile"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback;
  return next;
}

/** Domain email organisasi; satu-satunya domain yang boleh login lewat Google. */
export const BMH_EMAIL_DOMAIN = "bmh.or.id";

/** `true` hanya untuk alamat `...@bmh.or.id` (tanpa membedakan huruf besar/kecil). */
export function isBmhEmail(email: string | null | undefined): boolean {
  return !!email && email.trim().toLowerCase().endsWith(`@${BMH_EMAIL_DOMAIN}`);
}
