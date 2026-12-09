/** Halaman riwayat absensi peserta (di bawah /profile sehingga wajib login lewat middleware). */
export const ATTENDANCE_HISTORY_PATH = "/profile/riwayat-absensi";

export type HistorySession = { id: number; nama: string; hari: number | null };
export type HistoryAttendance = { session_id: number; checked_in_at: string };

export type HistoryDay = {
  hari: number | null;
  sessions: { id: number; nama: string; checkedInAt: string | null }[];
};

/**
 * Riwayat absensi satu peserta: semua sesi dikelompokkan per hari (urut hari lalu id),
 * tiap sesi diberi waktu absen bila tercatat.
 */
export function buildAttendanceHistory(sessions: HistorySession[], attendances: HistoryAttendance[]) {
  const checkedIn = new Map(attendances.map((a) => [a.session_id, a.checked_in_at]));
  const sorted = [...sessions].sort((a, b) => (a.hari ?? 0) - (b.hari ?? 0) || a.id - b.id);

  const days: HistoryDay[] = [];
  for (const s of sorted) {
    let day = days.at(-1);
    if (!day || day.hari !== s.hari) {
      day = { hari: s.hari, sessions: [] };
      days.push(day);
    }
    day.sessions.push({ id: s.id, nama: s.nama, checkedInAt: checkedIn.get(s.id) ?? null });
  }

  const attended = sorted.filter((s) => checkedIn.has(s.id)).length;
  return { days, attended, total: sorted.length };
}
