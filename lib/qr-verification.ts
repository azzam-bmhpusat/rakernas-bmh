/**
 * Layar Verifikasi QR Code (/admin/verifikasi-qr): setiap scan admin di /scan-absen
 * dikirim lewat Supabase Realtime Broadcast ke channel ini.
 * Isi payload hanya data yang memang sudah publik (nama, daerah, jabatan, foto di bucket publik).
 */

export const QR_VERIFY_CHANNEL = "qr-verifikasi";
export const QR_VERIFY_EVENT = "scan";
export const QR_VERIFY_HISTORY = 6;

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
  departemen?: string | null;
  kategori?: string | null;
  sesi?: string;
  avatarUrl?: string | null;
}

type ScanOutcome =
  | { status: "ok" | "already"; nama: string; daerah: string; sesi: string }
  | { status: "error"; message: string };

export interface ScanIdentity {
  jabatan?: string | null;
  departemen?: string | null;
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
    departemen: identity?.departemen?.trim() || null,
    kategori: identity?.kategori?.trim() || null,
    avatarUrl: identity?.avatarUrl ?? null,
  };
}

/** Menambah scan baru di depan riwayat tanpa duplikat. */
export function pushVerification(list: QrVerification[], item: QrVerification): QrVerification[] {
  return [item, ...list.filter((v) => v.id !== item.id)].slice(0, QR_VERIFY_HISTORY);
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
