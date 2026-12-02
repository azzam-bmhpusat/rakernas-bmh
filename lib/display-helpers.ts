import { avatarPublicUrl } from "@/lib/avatar";

export interface SessionData {
  id: number;
  slug: string;
  nama: string;
  hari?: number;
  tanggal?: string | null;
  is_active?: boolean;
}

export interface GuestData {
  id: string;
  nama: string;
  perwakilan_daerah: string;
  jabatan?: string | null;
  kategori?: string | null;
  created_at?: string;
}

export interface AttendanceData {
  id: string;
  session_id: number;
  guest_id?: string | null;
  nama: string;
  perwakilan_daerah: string;
  jabatan?: string | null;
  kategori?: string | null;
  is_walk_in: boolean;
  checked_in_at: string;
}

/** Broadcast dari database (migrasi 0032) setiap profiles.avatar_url berubah. */
export const DISPLAY_AVATAR_CHANNEL = "display-avatars";
export const DISPLAY_AVATAR_EVENT = "avatar";

export interface AvatarRow {
  id: string;
  avatar_url: string | null;
}

/** id profil → URL publik foto; baris tanpa foto diabaikan. */
export function toAvatarMap(rows: AvatarRow[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (const row of rows) {
    const url = avatarPublicUrl(row.avatar_url);
    if (url) map[row.id] = url;
  }
  return map;
}

/** Validasi payload broadcast avatar (data channel tidak tepercaya). */
export function isAvatarUpdate(value: unknown): value is AvatarRow {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return typeof v.id === "string" && (v.avatar_url === null || typeof v.avatar_url === "string");
}

export interface GuestAffiliationProps {
  perwakilan_daerah?: string | null;
  jabatan?: string | null;
  kategori?: string | null;
}

/**
 * Format label afiliasi/jabatan tamu untuk tampilan videotron, dialog, dan combobox
 * Contoh output:
 * - "Ketua Daerah — BMH Jawa Timur" (jika jabatan + daerah)
 * - "BMH Jawa Timur" (jika hanya daerah)
 */
export function formatGuestAffiliation(guest: GuestAffiliationProps): string {
  const jabatan = guest.jabatan?.trim();
  const daerah = guest.perwakilan_daerah?.trim();

  if (jabatan && daerah && daerah.toLowerCase() !== "pusat") {
    return `${jabatan} — ${daerah}`;
  }

  if (jabatan) {
    return jabatan;
  }

  return daerah || "Tamu Undangan";
}

/**
 * Menentukan tanggal WIB (Asia/Jakarta) dalam format YYYY-MM-DD
 */
export function getTodayWibDate(date = new Date()): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(date);
}

/**
 * Memilih sesi aktif berdasarkan parameter query `sesi` (1, 2, atau slug)
 * atau fallback ke sesi dengan tanggal WIB hari ini, dan default ke sesi 1.
 */
export function resolveActiveSession(
  sessions: SessionData[],
  querySesi?: string | string[] | null,
  todayWib: string = getTodayWibDate()
): SessionData {
  if (!sessions || sessions.length === 0) {
    return { id: 1, slug: "hari-1", nama: "Hari Pertama" };
  }

  const rawParam = Array.isArray(querySesi) ? querySesi[0] : querySesi;

  if (rawParam) {
    const trimmed = rawParam.trim().toLowerCase();
    const parsedNum = parseInt(trimmed, 10);

    const matchById = !isNaN(parsedNum)
      ? sessions.find((s) => s.id === parsedNum)
      : null;
    if (matchById) return matchById;

    const matchBySlug = sessions.find(
      (s) => s.slug.toLowerCase() === trimmed
    );
    if (matchBySlug) return matchBySlug;
  }

  // Fallback: cari sesi yang tanggalnya cocok dengan hari ini di WIB
  const matchByDate = sessions.find((s) => s.tanggal === todayWib);
  if (matchByDate) return matchByDate;

  // Fallback default: sesi 1 atau sesi pertama dalam daftar
  const defaultSession = sessions.find((s) => s.id === 1) || sessions[0];
  return defaultSession;
}

export interface DerivedAttendance {
  hadir: AttendanceData[];
  belumHadir: GuestData[];
  totalGuests: number;
  hadirCount: number;
  percentage: number;
}

/**
 * Menghitung daftar hadir, belum hadir, total tamu, dan persentase
 */
export function deriveAttendanceData(
  guests: GuestData[],
  attendances: AttendanceData[],
  activeSessionId: number
): DerivedAttendance {
  // Sudah Hadir: semua yang absen di sesi aktif, apa pun role-nya (termasuk walk-in), terbaru di atas.
  // Belum Hadir, total, dan progress: hanya peserta (view display_peserta).
  const guestIds = new Set(guests.map((g) => g.id));
  const hadir = attendances
    .filter((a) => a.session_id === activeSessionId)
    .sort((a, b) => {
      const timeA = new Date(a.checked_in_at).getTime();
      const timeB = new Date(b.checked_in_at).getTime();
      return timeB - timeA;
    });

  // Peserta terdaftar yang sudah hadir
  const checkedInGuestIds = new Set(
    hadir.map((h) => h.guest_id).filter((id): id is string => id != null && guestIds.has(id))
  );

  // Belum hadir: tamu terdaftar yang belum hadir di sesi ini
  const belumHadir = guests
    .filter((g) => !checkedInGuestIds.has(g.id))
    .sort((a, b) => {
      const cmpDaerah = (a.perwakilan_daerah ?? "").localeCompare(
        b.perwakilan_daerah ?? "",
        "id"
      );
      if (cmpDaerah !== 0) return cmpDaerah;
      return a.nama.localeCompare(b.nama, "id");
    });

  const totalGuests = guests.length;
  const hadirCount = checkedInGuestIds.size;
  const percentage =
    totalGuests > 0 ? Math.round((hadirCount / totalGuests) * 100) : 0;

  return {
    hadir,
    belumHadir,
    totalGuests,
    hadirCount,
    percentage,
  };
}

/**
 * Format jam dalam WIB (HH:mm:ss WIB)
 */
export function formatWibClock(date = new Date()): string {
  const timeStr = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(date);

  return `${timeStr.replace(/\./g, ":")} WIB`;
}

/**
 * Format waktu kehadiran: jam, menit, WIB, hari, dan tanggal lengkap
 * Contoh: "13:45 WIB • Jumat, 13 Nov 2027"
 */
export function formatAttendanceDateTime(dateInput?: string | Date | null): string {
  if (!dateInput) return "-";
  try {
    const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
    if (isNaN(d.getTime())) return "-";

    const timeStr = new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    })
      .format(d)
      .replace(/\./g, ":");

    const dateStr = new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      weekday: "long",
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(d);

    return `${timeStr} WIB • ${dateStr}`;
  } catch {
    return "-";
  }
}
