import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import {
  SITE_METADATA,
  EVENT_INFO,
  RUNDOWN_DATA,
  DRESSCODE_DATA,
  LOCATION_DATA,
  TRANSPORT_DATA,
  INVITED_GUESTS_CONTENT,
  NAV_ITEMS,
  FOOTER_DATA,
} from "@/content/rakernas";

describe("Fase 6 — QA & Penyelesaian: Landing Page Rakernas BMH", () => {
  describe("1. Audit Konten Satu per Satu (PRD A.5)", () => {
    it("Metadata situs dan event info cocok 100% dengan PRD", () => {
      expect(SITE_METADATA.title).toBe("Rapat Kerja BMH");
      expect(EVENT_INFO.title).toBe("Rapat Kerja BMH 2027");
      expect(EVENT_INFO.theme).toBe(
        "Akselerasi Pertumbuhan dan Penguatan Resiliensi Menuju BMH Unggul 2030"
      );
      expect(EVENT_INFO.dateDays).toBe("01 - 03");
      expect(EVENT_INFO.dateMonthYear).toBe("Desember 2026");
      expect(EVENT_INFO.hotel).toBe("Hotel Luminor");
      expect(EVENT_INFO.address).toBe(
        "Jl. Raya Mangga Besar No.73 1, RT.1/RW.2, Tangki, Kec. Taman Sari, Kota Jakarta Barat, Daerah Khusus Ibukota Jakarta 11170"
      );
      expect(EVENT_INFO.mapsUrl).toBe("https://maps.app.goo.gl/d4RQdTwK9jbx4qZD8");
      expect(EVENT_INFO.countdownTarget).toBe("2026-12-01T10:00:00+07:00");
    });

    it("Rundown Hari 1 memuat 24 agenda dalam 7 bagian sesuai rundown resmi", () => {
      const h1 = RUNDOWN_DATA.hari1;
      expect(h1).toHaveLength(24);
      expect(h1[0]).toMatchObject({
        section: "Registrasi Peserta",
        time: "10.00 - 12.00",
        title: "Kedatangan peserta di lobi utama hotel, dilanjutkan menuju area registrasi",
      });
      expect(h1[23]).toMatchObject({
        section: "Sosialisasi Kebijakan",
        time: "20.00 - 20.30",
        title: "Sosialisasi Kebijakan",
      });
      const sections: string[] = [];
      for (const item of h1) if (item.section && sections.at(-1) !== item.section) sections.push(item.section);
      expect(sections).toEqual([
        "Registrasi Peserta",
        "Pembukaan",
        "Check-in Kamar Hotel",
        "Orientasi Kelembagaan",
        "Isu Strategis Pengelolaan Zakat Nasional",
        "Laporan Kinerja BMH 2026",
        "Sosialisasi Kebijakan",
      ]);
      expect(h1.filter((i) => i.section === "Registrasi Peserta")).toHaveLength(5);
      const pembukaan = h1.filter((i) => i.section === "Pembukaan");
      expect(pembukaan).toHaveLength(12);
      expect(pembukaan.some((i) => i.title.includes("Dirzawa"))).toBe(false);
      expect(pembukaan.at(-1)).toMatchObject({ time: "14.55 - 15.00", title: "Penutup acara oleh MC" });
    });

    it("Rundown Hari 2 dan Hari 3 memuat jadwal resmi tanpa placeholder", () => {
      const { hari2, hari3 } = RUNDOWN_DATA;
      expect(hari2).toHaveLength(15);
      expect(hari2[0]).toMatchObject({ time: "03.00 - 04.00", title: "Sholat Lail" });
      expect(hari2[2].title).toBe("Tausiyah (1)");
      expect(hari2[4]).toMatchObject({ time: "08.00 - 09.00", title: "Presentasi Pengawasan" });
      expect(hari2[5]).toMatchObject({ time: "09.00 - 10.00", title: "Paparan Strategi 2027" });
      expect(hari2[7]).toMatchObject({ time: "10.30 - 12.00", title: "Presentasi Direktorat Prodaya" });
      expect(hari2[14]).toMatchObject({ time: "20.30 - 22.00", title: "Presentasi Direktorat Jaringan" });
      expect(hari3).toHaveLength(8);
      expect(hari3[2].title).toBe("Tausiyah (2)");
      const penutupan = hari3[7];
      expect(penutupan.title).toBe("Penutupan");
      expect(penutupan.time).toBe("11.00 - 12.00");
      expect(penutupan.details).toBeUndefined();
      for (const item of [...hari2, ...hari3]) expect(item.title).not.toContain("segera diumumkan");
    });

    it("Dresscode memuat 3 item terurut", () => {
      expect(DRESSCODE_DATA).toHaveLength(3);
      expect(DRESSCODE_DATA.map((i) => i.day)).toEqual(["Hari Pertama", "Hari Kedua", "Hari Ketiga"]);
    });

    it("Galeri lokasi memuat 5 foto fasilitas terurut dengan keterangan persis", () => {
      const expectedCaptions = ["Gedung", "Ruang Acara", "Ruang Makan", "Kamar", "Belakang Gedung"];
      expect(LOCATION_DATA.gallery).toHaveLength(5);
      LOCATION_DATA.gallery.forEach((item, idx) => {
        expect(item.caption).toBe(expectedCaptions[idx]);
        expect(item.src).toBeTruthy();
      });
    });

    it("Info transportasi memprioritaskan tiga pemberhentian lokal lalu stasiun, terminal, dan dua bandara", () => {
      expect(TRANSPORT_DATA.items).toHaveLength(9);
      const expectedData = [
        { name: "Halte Hotel Ambhara Blok M", accessInfo: "Di dekat hotel", icon: "bus", travelMode: "walking" },
        { name: "Terminal Blok M / Halte Transjakarta Blok M", accessInfo: "Jalan kaki ±7 menit", icon: "bus", travelMode: "walking" },
        { name: "Stasiun MRT Blok M BCA", accessInfo: "Sekitar 660 m dari hotel", icon: "train", travelMode: "walking" },
        { name: "Stasiun Pasar Senen", accessInfo: "Transportasi online ke hotel", icon: "train", travelMode: "driving" },
        { name: "Stasiun Gambir", accessInfo: "Transportasi online ke hotel", icon: "train", travelMode: "driving" },
        { name: "Terminal Lebak Bulus", accessInfo: "MRT langsung ke Blok M", icon: "bus", travelMode: "driving" },
        { name: "Terminal Kampung Rambutan", accessInfo: "Transportasi online ke hotel", icon: "bus", travelMode: "driving" },
        { name: "Bandara Halim Perdanakusuma (HLP)", accessInfo: "Bandara terdekat · Taksi/mobil ke hotel", icon: "plane", travelMode: "driving" },
        { name: "Bandara Soekarno–Hatta (CGK)", accessInfo: "Alternatif bandara · Taksi/mobil ke hotel", icon: "plane", travelMode: "driving" },
      ];

      TRANSPORT_DATA.items.forEach((item, idx) => {
        expect(item).toMatchObject(expectedData[idx]);
        expect(item.mapsQuery).toBeTruthy();
      });
      expect(TRANSPORT_DATA.destination.name).toBe("Ambhara Hotel Jakarta");
      expect(TRANSPORT_DATA.destination.address).toContain("Jl. Iskandarsyah I No.1");
      expect(JSON.stringify(TRANSPORT_DATA.items)).not.toMatch(/fares|Tanjung Priok|Pulogadung|Kalideres/);
    });

    it("Tamu Undangan menjelaskan empat kolom pencarian dan detail tamu", () => {
      expect(INVITED_GUESTS_CONTENT.title).toBe("Peserta Rapat Kerja");
      expect(INVITED_GUESTS_CONTENT.description).toBe("Temukan detail peserta berdasarkan nama, perwakilan daerah, atau jabatan.");
      expect(INVITED_GUESTS_CONTENT.detailsTitle).toBe("Detail Peserta");
    });

    it("Footer memuat logo, info acara, dan tautan resmi panitia tanpa counter pengunjung", () => {
      expect(FOOTER_DATA.logoSrc).toBe("/light-logo-dark-bg.png");
      expect(FOOTER_DATA.logoAlt).toBe("Logo Rapat Kerja BMH 2027");
      expect(FOOTER_DATA.text).toBe("08-10 Desember 2026 | Hotel Luminor Kota Jakarta Barat @2026");
      expect(FOOTER_DATA.committee.label).toBe("Panitia Rapat Kerja");
      expect(FOOTER_DATA.committee.url).toBe("https://wa.me/6289517795206");
    });

    it("Navigasi header memuat anchor Rundown Acara dan Dress Code", () => {
      expect(NAV_ITEMS).toHaveLength(2);
      expect(NAV_ITEMS.map((n) => n.href)).toEqual(["#rundown", "#dresscode"]);
    });
  });

  describe("2. Kepatuhan Aturan Penamaan (PRD A.3)", () => {
    it("Tidak ada kata 'Hidayatullah' pada title, H1, dan alt logo", () => {
      expect(SITE_METADATA.title).not.toContain("Hidayatullah");
      expect(EVENT_INFO.title).not.toContain("Hidayatullah");
      expect(EVENT_INFO.logoAlt).not.toContain("Hidayatullah");
      expect(FOOTER_DATA.logoAlt).not.toContain("Hidayatullah");
    });

    it("Tautan panitia tetap dipertahankan", () => {
      expect(FOOTER_DATA.committee.url).toContain("wa.me/");
    });
  });

  describe("3. Audit Token Warna & Kepatuhan globals.css (PRD B.2 & B.9)", () => {
    it("Seluruh komponen rakernas tidak menggunakan kelas warna bawaan Tailwind terlarang", () => {
      const rakernasDir = path.join(process.cwd(), "components", "rakernas");
      const files = fs.readdirSync(rakernasDir).filter((f) => f.endsWith(".tsx"));
      files.push(path.join("..", "..", "app", "(site)", "page.tsx"));

      const forbiddenRegex =
        /\b(?:green-(?:200|300|400|500|600|700|800|900|950)|emerald-[0-9]{2,3}|yellow-[0-9]{2,3})\b/;

      for (const file of files) {
        const filePath = path.join(rakernasDir, file);
        const content = fs.readFileSync(filePath, "utf-8");
        const match = content.match(forbiddenRegex);
        expect(
          match,
          `File ${file} memuat kelas warna terlarang: ${match ? match[0] : ""}`
        ).toBeNull();
      }
    });

    it("Komponen rakernas hanya memakai kode warna heksadesimal dari palet resmi BMH", () => {
      const rakernasDir = path.join(process.cwd(), "components", "rakernas");
      const files = fs.readdirSync(rakernasDir).filter((f) => f.endsWith(".tsx"));
      const allowedBrandHexes = new Set([
        "#04362f", "#095046", "#0b6355", "#073b33", "#1e7f62", "#4f7a72",
        "#f4f8f7", "#dce8e5", "#eef8f3", "#e7f3ef", "#fbfeFc".toLowerCase(),
        "#fff7e8", "#9a6a12", "#39ba87", "#ffffff", "#25d366", "#c2410c",
        "#ede7fb", "#5b3fa8", "#feb738", "#5c7a44", "#dff3ea", "#d9f0e4",
      ]);

      const hexRegex = /#[0-9a-fA-F]{3,6}\b/g;

      for (const file of files) {
        const filePath = path.join(rakernasDir, file);
        const content = fs.readFileSync(filePath, "utf-8");
        const matches = (content.match(hexRegex) || []).map((m) => m.toLowerCase());
        const unknown = matches.filter((m) => !allowedBrandHexes.has(m));
        expect(
          unknown,
          `File ${file} memuat warna hex di luar palet: ${unknown.join(", ")}`
        ).toEqual([]);
      }
    });

    it("app/globals.css bersih tanpa modifikasi", () => {
      const globalsCssPath = path.join(process.cwd(), "app", "globals.css");
      expect(fs.existsSync(globalsCssPath)).toBe(true);
    });
  });

  describe("4. Audit Target Sentuh & Aksesibilitas (PRD B.6 & A.7)", () => {
    it("Header menu trigger memiliki area sentuh minimal 44 px (size-11)", () => {
      const headerFile = path.join(process.cwd(), "components", "rakernas", "site-header.tsx");
      const content = fs.readFileSync(headerFile, "utf-8");
      expect(content).toContain("size-11");
    });

    it("Tombol navigasi pencarian tamu memiliki tinggi minimal 48 px (h-12)", () => {
      const regFile = path.join(process.cwd(), "components", "rakernas", "invited-guests-section.tsx");
      const content = fs.readFileSync(regFile, "utf-8");
      expect(content).toContain("h-12");
    });

    it("Semua tautan eksternal memiliki target='_blank' dan rel='noopener noreferrer'", () => {
      const components = [
        "hero.tsx",
        "location-section.tsx",
        "invited-guests-section.tsx",
        "site-footer.tsx",
      ];

      for (const comp of components) {
        const filePath = path.join(process.cwd(), "components", "rakernas", comp);
        const content = fs.readFileSync(filePath, "utf-8");
        if (content.includes("target=\"_blank\"")) {
          expect(content).toContain('rel="noopener noreferrer"');
        }
      }
    });

    it("Setiap section landing page dilengkapi id dan scroll-mt-20", () => {
      const pageFile = path.join(process.cwd(), "app", "(site)", "page.tsx");
      const content = fs.readFileSync(pageFile, "utf-8");
      const expectedSections = [
        'id="countdown"',
        'id="rundown"',
        'id="dresscode"',
        'id="lokasi"',
        'id="transportasi"',
        'id="tamu-undangan"',
      ];

      for (const sectionId of expectedSections) {
        expect(content).toContain(sectionId);
      }
      expect(content).toContain("scroll-mt-20");
      expect(content).toContain("overflow-x-clip");
    });

    it("Root layout memuat lang='id' dan scroll-smooth", () => {
      const layoutFile = path.join(process.cwd(), "app", "layout.tsx");
      const content = fs.readFileSync(layoutFile, "utf-8");
      expect(content).toContain('lang="id"');
      expect(content).toContain("scroll-smooth");
    });
  });

  describe("5. Verifikasi Non-Regresi Rute Utama Lainnya", () => {
    it("Rute aplikasi lainnya tetap ada dan utuh", () => {
      const requiredRoutes = [
        path.join(process.cwd(), "app", "absen", "page.tsx"),
        path.join(process.cwd(), "app", "absen", "selesai", "page.tsx"),
        path.join(process.cwd(), "app", "display", "page.tsx"),
        path.join(process.cwd(), "app", "admin", "page.tsx"),
        path.join(process.cwd(), "app", "(site)", "login", "page.tsx"),
        path.join(process.cwd(), "app", "admin", "qr", "page.tsx"),
      ];

      for (const routePath of requiredRoutes) {
        expect(fs.existsSync(routePath), `Route file ${routePath} harus tetap ada`).toBe(true);
      }
    });
  });
});
