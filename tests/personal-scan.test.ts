import { describe, expect, it } from "vitest";
import { hariLabel, isPersonalScanResult, personalScanChannel } from "@/lib/qr-verification";
import { filterAbsentParticipants, type ExportAttendance } from "@/lib/attendance-export";

describe("personalScanChannel", () => {
  it("memakai tanda tangan QR, bukan id profil", () => {
    const token = "BMH:3F2A1B4C-0000-4000-8000-000000000001.ABCDEF0123456789ABCDEF0123456789";
    expect(personalScanChannel(token)).toBe("absen-saya:ABCDEF0123456789ABCDEF0123456789");
    expect(personalScanChannel(token)).not.toContain("3F2A1B4C");
  });
});

describe("isPersonalScanResult", () => {
  it("menerima payload valid", () => {
    expect(isPersonalScanResult({ status: "ok", sesi: "Masuk Setelah Isoma", hari: 2 })).toBe(true);
    expect(isPersonalScanResult({ status: "error", message: "Sesi ditutup" })).toBe(true);
  });
  it("menolak payload tidak valid", () => {
    expect(isPersonalScanResult(null)).toBe(false);
    expect(isPersonalScanResult({ status: "hore" })).toBe(false);
    expect(isPersonalScanResult({ status: "ok", sesi: 5 })).toBe(false);
    expect(isPersonalScanResult({ status: "ok", hari: "2" })).toBe(false);
  });
});

describe("hariLabel", () => {
  it("memberi nama hari", () => {
    expect(hariLabel(2)).toBe("Hari Kedua");
    expect(hariLabel(5)).toBe("Hari 5");
    expect(hariLabel(null)).toBe("");
  });
});

describe("filterAbsentParticipants", () => {
  const sessions = [
    { id: 4, nama: "Absen Masuk Pagi", hari: 2 },
    { id: 5, nama: "Masuk Setelah Isoma", hari: 2 },
  ];
  const participants = [
    { id: "a", nama: "Ahmad", perwakilan_daerah: "Jatim", jabatan: "Kacab" },
    { id: "b", nama: "Budi", perwakilan_daerah: "Jabar", jabatan: null },
    { id: "c", nama: "Citra", perwakilan_daerah: "Jatim", jabatan: null },
  ];
  const att = (id: string, sessionId: number, guestId: string, nama: string, daerah: string): ExportAttendance => ({
    id,
    session_id: sessionId,
    guest_id: guestId,
    nama,
    perwakilan_daerah: daerah,
    is_walk_in: false,
    checked_in_at: "2027-01-11T01:00:00Z",
  });
  const attendances = [att("1", 4, "a", "Ahmad", "Jatim"), att("2", 5, "b", "Budi", "Jabar")];

  it("menghitung per sesi", () => {
    const res = filterAbsentParticipants(participants, attendances, sessions, { sessionId: 5 });
    expect(res.map((p) => p.id)).toEqual(["a", "c"]);
  });
  it("tanpa filter sesi: belum pernah hadir", () => {
    expect(filterAbsentParticipants(participants, attendances, sessions, {}).map((p) => p.id)).toEqual(["c"]);
  });
  it("ikut filter daerah & pencarian", () => {
    expect(filterAbsentParticipants(participants, attendances, sessions, { sessionId: 4, daerah: "Jabar" }).map((p) => p.id)).toEqual(["b"]);
    expect(filterAbsentParticipants(participants, attendances, sessions, { sessionId: 4, q: "cit" }).map((p) => p.id)).toEqual(["c"]);
  });
});
