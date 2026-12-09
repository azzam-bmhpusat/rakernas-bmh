import { describe, it, expect } from "vitest";
import { buildAttendanceHistory } from "../lib/attendance-history";

describe("buildAttendanceHistory", () => {
  const sessions = [
    { id: 4, nama: "Absen Masuk Pagi", hari: 2 },
    { id: 2, nama: "Masuk Setelah Isoma", hari: 1 },
    { id: 1, nama: "Absen Masuk Pagi", hari: 1 },
  ];

  it("mengelompokkan sesi per hari terurut dan menandai yang hadir", () => {
    const { days, attended, total } = buildAttendanceHistory(sessions, [
      { session_id: 2, checked_in_at: "2026-11-14T06:00:00Z" },
    ]);
    expect(days.map((d) => d.hari)).toEqual([1, 2]);
    expect(days[0].sessions.map((s) => s.id)).toEqual([1, 2]);
    expect(days[0].sessions[1].checkedInAt).toBe("2026-11-14T06:00:00Z");
    expect(days[0].sessions[0].checkedInAt).toBeNull();
    expect(attended).toBe(1);
    expect(total).toBe(3);
  });

  it("tanpa absensi: semua belum absen", () => {
    const { attended, days } = buildAttendanceHistory(sessions, []);
    expect(attended).toBe(0);
    expect(days.flatMap((d) => d.sessions).every((s) => s.checkedInAt === null)).toBe(true);
  });
});
