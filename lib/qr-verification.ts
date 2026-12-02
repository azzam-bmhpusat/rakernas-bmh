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
