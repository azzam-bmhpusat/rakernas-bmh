/**
 * Layar Verifikasi QR Code (/admin/verifikasi-qr): setiap scan admin di /scan-absen
 * dikirim lewat Supabase Realtime Broadcast ke channel ini.
 * Isi payload hanya data yang memang sudah publik (nama, daerah, jabatan, foto di bucket publik).
 */

export const QR_VERIFY_CHANNEL = "qr-verifikasi";
export const QR_VERIFY_EVENT = "scan";
export const QR_VERIFY_HISTORY = 6;
/** Admin di /scan-absen mengatur volume bunyi layar verifikasi dari jauh lewat event ini. */
export const QR_VERIFY_VOLUME_EVENT = "volume";
export const DEFAULT_SCAN_VOLUME = 0.6;

/** Channel broadcast Verifikasi QR terisolasi per tenant (Pusat tetap "qr-verifikasi"). */
export function qrVerifyChannel(tenantSlug = "pusat"): string {
  return !tenantSlug || tenantSlug === "pusat" ? QR_VERIFY_CHANNEL : `${QR_VERIFY_CHANNEL}:${tenantSlug}`;
}

export type VerificationStatus = "ok" | "already" | "error";

export interface QrVerification {
  id: string;
  status: VerificationStatus;
  /** ISO waktu scan */
  at: string;
  message?: string;
  nama?: string;
  daerah?: string;
  jabatan?: string | null;
  kategori?: string | null;
  sesi?: string;
  avatarUrl?: string | null;
}

type ScanOutcome =
  | { status: "ok" | "already"; nama: string; daerah: string; sesi: string }
  | { status: "error"; message: string };

export interface ScanIdentity {
  jabatan?: string | null;
  kategori?: string | null;
  avatarUrl?: string | null;
}

/** Membangun payload broadcast dari hasil scan. */
export function toVerification(
  result: ScanOutcome,
  identity: ScanIdentity | null,
  at: Date,
  id: string
): QrVerification {
  const base = { id, status: result.status, at: at.toISOString() };
  if (result.status === "error") return { ...base, message: result.message };
  return {
    ...base,
    nama: result.nama,
    daerah: result.daerah,
    sesi: result.sesi,
    jabatan: identity?.jabatan?.trim() || null,
    kategori: identity?.kategori?.trim() || null,
    avatarUrl: identity?.avatarUrl ?? null,
  };
}

/** Menambah scan baru di depan riwayat tanpa duplikat. */
export function pushVerification(list: QrVerification[], item: QrVerification): QrVerification[] {
  return [item, ...list.filter((v) => v.id !== item.id)].slice(0, QR_VERIFY_HISTORY);
}

/** Volume 0..1 dibulatkan 2 desimal; nilai tak valid jatuh ke default. */
export function clampVolume(value: unknown): number {
  const n = typeof value === "number" ? value : Number.NaN;
  if (!Number.isFinite(n)) return DEFAULT_SCAN_VOLUME;
  return Math.round(Math.min(1, Math.max(0, n)) * 100) / 100;
}

export function isVolumeUpdate(value: unknown): value is { volume: number } {
  return !!value && typeof value === "object" && typeof (value as { volume?: unknown }).volume === "number"
    && Number.isFinite((value as { volume: number }).volume);
}

/** Peserta yang sudah hadir tetap sah, jadi bunyinya sama dengan berhasil. */
export function soundFor(status: VerificationStatus): "success" | "fail" {
  return status === "error" ? "fail" : "success";
}

const HARI_LABELS = ["Hari Pertama", "Hari Kedua", "Hari Ketiga"];

/** "Hari Pertama" / "Hari Kedua" / "Hari Ketiga"; hari lain jadi "Hari n". */
export function hariLabel(hari: number | null | undefined): string {
  if (hari == null || !Number.isFinite(hari)) return "";
  return HARI_LABELS[hari - 1] ?? `Hari ${hari}`;
}

// ---------- Hasil scan untuk dialog QR milik peserta ----------

/** Event broadcast hasil scan ke kanal pribadi peserta. */
export const PERSONAL_SCAN_EVENT = "hasil";

export interface PersonalScanResult {
  status: VerificationStatus;
  sesi?: string;
  hari?: number | null;
  message?: string;
}

/**
 * Kanal pribadi diturunkan dari tanda tangan HMAC di QR peserta (`BMH:<UUID>.<SIG>`),
 * jadi hanya pemilik QR (dan server) yang tahu namanya. Server wajib memakai token kanonik.
 */
export function personalScanChannel(userQrToken: string): string {
  const sig = userQrToken.slice(userQrToken.lastIndexOf(".") + 1).toUpperCase();
  return `absen-saya:${sig}`;
}

export function isPersonalScanResult(value: unknown): value is PersonalScanResult {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  if (v.status !== "ok" && v.status !== "already" && v.status !== "error") return false;
  if (v.sesi !== undefined && typeof v.sesi !== "string") return false;
  if (v.message !== undefined && typeof v.message !== "string") return false;
  if (v.hari !== undefined && v.hari !== null && typeof v.hari !== "number") return false;
  return true;
}

/** Validasi ringan payload yang datang dari channel (data tidak tepercaya). */
export function isVerification(value: unknown): value is QrVerification {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === "string" &&
    typeof v.at === "string" &&
    (v.status === "ok" || v.status === "already" || v.status === "error")
  );
}
