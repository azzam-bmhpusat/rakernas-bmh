import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildNationalMonitoringOverview,
  buildRegionMonitoringDetail,
} from "@/lib/monitoring-daerah";
import { RESERVED_TENANT_SLUGS, type TenantInfo } from "@/lib/tenant";

const PUSAT: TenantInfo = {
  id: "00000000-0000-4000-8000-000000000001",
  slug: "pusat",
  nama: "BMH Pusat (Nasional)",
  kota: "Jakarta",
  isPusat: true,
  isActive: true,
};

const JATIM: TenantInfo = {
  id: "00000000-0000-4000-8000-000000000002",
  slug: "jawa-timur",
  nama: "BMH Jawa Timur",
  kota: "Surabaya",
  isPusat: false,
  isActive: true,
};

const JABAR: TenantInfo = {
  id: "00000000-0000-4000-8000-000000000003",
  slug: "jawa-barat",
  nama: "BMH Jawa Barat",
  kota: "Bandung",
  isPusat: false,
  isActive: true,
};

describe("buildNationalMonitoringOverview", () => {
  it("menghitung rasio hadir/total peserta unik tanpa melebihi 100% dan memisahkan walk-in", () => {
    const overview = buildNationalMonitoringOverview({
      tenants: [PUSAT, JATIM, JABAR],
      eventSettings: [
        { tenant_id: JATIM.id, event_name: "Rakerwil BMH Jawa Timur", venue_name: "Hotel Surabaya" },
      ],
      participants: [
        {
          id: "p-1",
          tenant_id: JATIM.id,
          nama: "Ahmad Fauzi",
          perwakilan_daerah: "Surabaya",
          jabatan: "Kepala Perwakilan",
          keterangan_kehadiran: "offline",
        },
        {
          id: "p-2",
          tenant_id: JATIM.id,
          nama: "Budi Santoso",
          perwakilan_daerah: "Malang",
          jabatan: "Kabid Program",
          keterangan_kehadiran: "offline",
        },
        {
          id: "p-3",
          tenant_id: JATIM.id,
          nama: "Citra Lestari",
          perwakilan_daerah: "Kediri",
          jabatan: null,
          keterangan_kehadiran: "online",
        },
      ],
      sessions: [
        { id: 10, tenant_id: JATIM.id, nama: "Pembukaan", hari: 1, is_active: true },
        { id: 11, tenant_id: JATIM.id, nama: "Pleno I", hari: 1, is_active: false },
        { id: 12, tenant_id: JATIM.id, nama: "Pleno II", hari: 2, is_active: true },
      ],
      attendances: [
        // p-1 hadir di 3 sesi lewat guest_id -> tetap dihitung 1 peserta unik
        {
          id: "a-1",
          tenant_id: JATIM.id,
          session_id: 10,
          guest_id: "p-1",
          nama: "Ahmad Fauzi",
          perwakilan_daerah: "Surabaya",
          is_walk_in: false,
          checked_in_at: "2026-12-04T08:00:00Z",
        },
        {
          id: "a-2",
          tenant_id: JATIM.id,
          session_id: 11,
          guest_id: "p-1",
          nama: "Ahmad Fauzi",
          perwakilan_daerah: "Surabaya",
          is_walk_in: false,
          checked_in_at: "2026-12-04T10:00:00Z",
        },
        {
          id: "a-3",
          tenant_id: JATIM.id,
          session_id: 12,
          guest_id: "p-1",
          nama: "Ahmad Fauzi",
          perwakilan_daerah: "Surabaya",
          is_walk_in: false,
          checked_in_at: "2026-12-05T08:30:00Z",
        },
        // p-2 hadir lewat fallback nama+daerah (guest_id null)
        {
          id: "a-4",
          tenant_id: JATIM.id,
          session_id: 10,
          guest_id: null,
          nama: "  budi santoso ",
          perwakilan_daerah: "MALANG",
          is_walk_in: false,
          checked_in_at: "2026-12-04T08:15:00Z",
        },
        // Walk-in di JATIM tidak menambah pesertaHadirUnik terdaftar
        {
          id: "a-5",
          tenant_id: JATIM.id,
          session_id: 10,
          guest_id: null,
          nama: "Tamu Undangan Luar",
          perwakilan_daerah: "Surabaya",
          is_walk_in: true,
          checked_in_at: "2026-12-04T08:20:00Z",
        },
        // Walk-in di JABAR yang memiliki 0 peserta terdaftar -> kehadiranPct tetap 0
        {
          id: "a-6",
          tenant_id: JABAR.id,
          session_id: 20,
          guest_id: null,
          nama: "Tamu Jabar",
          perwakilan_daerah: "Bandung",
          is_walk_in: true,
          checked_in_at: "2026-12-04T09:00:00Z",
        },
      ],
      albums: [
        {
          id: 1,
          tenant_id: JATIM.id,
          judul: "Pembukaan Rakerwil",
          tanggal: "2026-12-04",
          lokasi: "Ballroom",
          jumlah_foto: 45,
          cover_path: "/galeri-fasilitas-hotel/ruang-acara.jpg",
          deskripsi: "Dokumentasi pembukaan",
          drive_url: "https://drive.google.com/drive/folders/abc",
          updated_at: "2026-12-04T12:00:00Z",
        },
      ],
      contributions: [
        {
          id: 1,
          tenant_id: JATIM.id,
          uploader_name: "Ahmad",
          storage_path: "kontribusi/u1/foto.jpg",
          created_at: "2026-12-04T13:00:00Z",
        },
      ],
      materials: [
        {
          id: 1,
          tenant_id: JATIM.id,
          judul: "Arah Program 2027",
          pemateri: "Kadiv Program",
          jabatan: "BMH Jatim",
          sesi: "Pleno I",
          tanggal: "2026-12-04",
          waktu: "10.00",
          format: "PDF",
          ukuran: "3 MB",
          deskripsi: "",
          drive_url: "https://drive.google.com/file/d/xyz",
          updated_at: "2026-12-04T11:00:00Z",
        },
      ],
      minutes: [
        {
          id: 1,
          tenant_id: JATIM.id,
          judul: "Notula Pleno I",
          tanggal: "2026-12-04",
          waktu: "10.00-12.00",
          tempat: "Ballroom",
          notulis: "Sekretaris",
          jumlah_peserta: 30,
          sesi: [{ tema: "Evaluasi", pengisi: "Ketua", isi: "Ringkasan hasil" }],
          status: "Final",
          drive_url: null,
          updated_at: "2026-12-04T14:00:00Z",
        },
        {
          id: 2,
          tenant_id: JATIM.id,
          judul: "Notula Komisi",
          tanggal: "2026-12-05",
          waktu: "09.00-11.00",
          tempat: "Ruang A",
          notulis: "Staf",
          jumlah_peserta: 15,
          sesi: [],
          status: "Draf",
          drive_url: null,
          updated_at: "2026-12-05T11:00:00Z",
        },
      ],
      highlights: [
        { id: 1, tenant_id: JATIM.id, nilai: "25%", label: "Target tumbuh", urutan: 0 },
      ],
    });

    const jatim = overview.regions.find((r) => r.id === JATIM.id)!;
    expect(jatim.pesertaTotal).toBe(3);
    expect(jatim.pesertaHadirUnik).toBe(2);
    expect(jatim.kehadiranPct).toBe(67);
    expect(jatim.totalCheckIn).toBe(5);
    expect(jatim.walkInCount).toBe(1);
    expect(jatim.sessionsTotal).toBe(3);
    expect(jatim.sessionsActive).toBe(2);
    expect(jatim.albumCount).toBe(1);
    expect(jatim.albumPhotoSum).toBe(45);
    expect(jatim.contributionCount).toBe(1);
    expect(jatim.materiCount).toBe(1);
    expect(jatim.materiWithLinkCount).toBe(1);
    expect(jatim.notulaCount).toBe(2);
    expect(jatim.notulaFinalCount).toBe(1);
    expect(jatim.notulaDraftCount).toBe(1);
    expect(jatim.highlightCount).toBe(1);
    expect(jatim.completenessScore).toBe(4);
    expect(jatim.completenessFlags).toEqual({
      absensi: true,
      galeri: true,
      materi: true,
      notula: true,
    });

    const jabar = overview.regions.find((r) => r.id === JABAR.id)!;
    expect(jabar.pesertaTotal).toBe(0);
    expect(jabar.pesertaHadirUnik).toBe(0);
    expect(jabar.kehadiranPct).toBe(0);
    expect(jabar.walkInCount).toBe(1);
    expect(jabar.completenessScore).toBe(1);
    expect(jabar.completenessFlags.absensi).toBe(true);

    const pusat = overview.regions.find((r) => r.id === PUSAT.id)!;
    expect(pusat.completenessScore).toBe(0);

    expect(overview.albums).toHaveLength(1);
    expect(overview.contributions).toHaveLength(1);
    expect(overview.materials).toHaveLength(1);
    expect(overview.minutes).toHaveLength(2);
  });
});

describe("buildRegionMonitoringDetail", () => {
  it("menghitung rasio hadir/total tiap sesi dan memisahkan status hadir/belum peserta", () => {
    const detail = buildRegionMonitoringDetail({
      tenant: JATIM,
      eventSetting: { tenant_id: JATIM.id, event_name: "Rakerwil Jatim", venue_name: "Hotel" },
      participants: [
        { id: "p-1", tenant_id: JATIM.id, nama: "Siti", perwakilan_daerah: "Surabaya" },
        { id: "p-2", tenant_id: JATIM.id, nama: "Amin", perwakilan_daerah: "Malang" },
      ],
      sessions: [
        { id: 1, tenant_id: JATIM.id, nama: "Pembukaan", hari: 1, is_active: true },
        { id: 2, tenant_id: JATIM.id, nama: "Komisi", hari: 2, is_active: true },
      ],
      attendances: [
        {
          id: "a-1",
          tenant_id: JATIM.id,
          session_id: 1,
          guest_id: "p-1",
          nama: "Siti",
          perwakilan_daerah: "Surabaya",
          is_walk_in: false,
          checked_in_at: "2026-12-04T08:00:00Z",
        },
        {
          id: "a-2",
          tenant_id: JATIM.id,
          session_id: 1,
          guest_id: null,
          nama: "Walkin",
          perwakilan_daerah: "Surabaya",
          is_walk_in: true,
          checked_in_at: "2026-12-04T08:05:00Z",
        },
      ],
      albums: [],
      contributions: [],
      materials: [],
      minutes: [],
      highlights: [{ id: 1, tenant_id: JATIM.id, nilai: "100%", label: "Komitmen", urutan: 0 }],
    });

    expect(detail.sessions).toHaveLength(2);
    expect(detail.sessions[0]).toMatchObject({
      id: 1,
      hadirTerdaftar: 1,
      walkIn: 1,
      totalHadir: 2,
      totalPeserta: 2,
      persen: 50,
    });
    expect(detail.sessions[1]).toMatchObject({
      id: 2,
      hadirTerdaftar: 0,
      walkIn: 0,
      totalHadir: 0,
      totalPeserta: 2,
      persen: 0,
    });

    const amin = detail.participants.find((p) => p.id === "p-2")!;
    const siti = detail.participants.find((p) => p.id === "p-1")!;
    expect(amin.hadir).toBe(false);
    expect(amin.attendedSessionIds).toEqual([]);
    expect(siti.hadir).toBe(true);
    expect(siti.attendedSessionIds).toEqual([1]);
    expect(detail.highlights).toHaveLength(1);
  });
});

describe("Guardrails & Cache Components /monitoring-daerah", () => {
  it("mendaftarkan monitoring-daerah sebagai reserved slug dan melindungi di middleware", () => {
    expect(RESERVED_TENANT_SLUGS.has("monitoring-daerah")).toBe(true);

    const mw = fs.readFileSync(
      path.join(process.cwd(), "lib", "supabase", "middleware.ts"),
      "utf-8"
    );
    expect(mw).toContain('"/monitoring-daerah"');
    expect(mw).toContain('pathname.startsWith("/monitoring-daerah")');
  });

  it("membungkus halaman monitoring-daerah dan [slug] dengan Suspense dan connection()", () => {
    for (const rel of [
      ["app", "(admin)", "monitoring-daerah", "page.tsx"],
      ["app", "(admin)", "monitoring-daerah", "[slug]", "page.tsx"],
    ]) {
      const src = fs.readFileSync(path.join(process.cwd(), ...rel), "utf-8");
      expect(src).toContain("<Suspense");
      expect(src).toContain("connection()");
      expect(src).toContain("isSuperAdmin");
    }
  });

  it("TabsList monitoring menimpa tinggi bawaan agar tab aktif tidak terpotong", () => {
    for (const file of ["monitoring-daerah-board.tsx", "monitoring-daerah-detail.tsx"]) {
      const src = fs.readFileSync(
        path.join(process.cwd(), "components", "admin", file),
        "utf-8"
      );
      expect(src).toContain("<TabsList className=\"group-data-horizontal/tabs:h-auto");
    }
  });
});
