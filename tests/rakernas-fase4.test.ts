import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { DRESSCODE_DATA, LOCATION_DATA, EVENT_INFO } from "../content/rakernas";

describe("Fase 4 — Dress Code & Lokasi (PRD Rakernas BMH)", () => {
  const dresscodeFile = path.join(
    __dirname,
    "../components/rakernas/dresscode-carousel.tsx"
  );
  const locationFile = path.join(
    __dirname,
    "../components/rakernas/location-section.tsx"
  );
  const pageFile = path.join(__dirname, "../app/(site)/page.tsx");

  const dresscodeContent = fs.readFileSync(dresscodeFile, "utf-8");
  const locationContent = fs.readFileSync(locationFile, "utf-8");
  const pageContent = fs.readFileSync(pageFile, "utf-8");

  describe("S4 — Dress Code Section", () => {
    it("menggunakan komponen Image dan RevealStagger untuk kartu busana", () => {
      expect(dresscodeContent).toContain("Image");
      expect(dresscodeContent).toContain("RevealStagger");
      expect(dresscodeContent).toContain("RevealItem");
    });

    it("menerapkan tata letak grid 3 kolom di desktop (md:grid-cols-3)", () => {
      expect(dresscodeContent).toContain("md:grid-cols-3");
    });

    it("merender item dress code dari props/DRESSCODE_DATA", () => {
      expect(DRESSCODE_DATA).toHaveLength(3);
      expect(dresscodeContent).toContain("items = DRESSCODE_DATA");
      expect(dresscodeContent).toContain("items.map");
      DRESSCODE_DATA.forEach((item) => {
        expect(item.src).toMatch(/^\/dresscode\/[123]\.png$/);
        expect(item.alt).toMatch(/^Dress code hari /);
      });
    });

    it("mengatur image sizes responsif pada gambar dress code", () => {
      expect(dresscodeContent).toContain("sizes=");
      expect(dresscodeContent).toContain("33vw");
      expect(dresscodeContent).toContain("100vw");
    });
  });

  describe("S5 — Lokasi Rakernas (FR-07, B.5 & B.6)", () => {
    it("dideklarasikan sebagai Client Component ('use client')", () => {
      expect(locationContent).toMatch(/^"use client"/);
    });

    it("mengganti banner placeholder dengan peta pada koordinat hotel resmi", () => {
      expect(locationContent).toContain("<LocationMap location={settings} />");
      expect(locationContent).not.toContain("LOCATION_DATA.banner.src");
      expect(LOCATION_DATA.map.coordinates).toEqual([106.823191, -6.148531]);
      expect(LOCATION_DATA.map.zoom).toBe(6);
      expect(LOCATION_DATA.map.styleUrl).toBe("https://tiles.openfreemap.org/styles/positron");
    });

    it("menampilkan nama hotel dan alamat lengkap dari LOCATION_DATA", () => {
      expect(locationContent).toContain("settings.venueName");
      expect(locationContent).toContain("settings.venueAddress");
      expect(LOCATION_DATA.hotel).toBe(EVENT_INFO.hotel);
      expect(LOCATION_DATA.address).toBe(EVENT_INFO.address);
    });

    it("memiliki tombol aksi Google Map dengan tautan eksternal yang benar dan tab baru", () => {
      expect(locationContent).toContain("settings.mapsUrl");
      expect(locationContent).toContain("Buka di Google Maps");
      expect(locationContent).toContain('target="_blank"');
      expect(locationContent).toContain('rel="noopener noreferrer"');
      expect(LOCATION_DATA.mapsUrl).toBe("https://maps.app.goo.gl/d4RQdTwK9jbx4qZD8");
      expect(LOCATION_DATA.mapsButtonLabel).toBe("Google Map Hotel Luminor");
    });

    it("menampilkan 5 foto galeri dari LOCATION_DATA dengan urutan keterangan persis", () => {
      expect(LOCATION_DATA.gallery).toHaveLength(5);
      const expectedCaptions = ["Gedung", "Ruang Acara", "Ruang Makan", "Kamar", "Belakang Gedung"];
      expect(LOCATION_DATA.gallery.map((g) => g.caption)).toEqual(expectedCaptions);
      expect(locationContent).toContain("facilities = LOCATION_DATA.gallery");
      expect(locationContent).toContain("items={facilities}");
    });

    it("menerapkan galeri potret 3:4 dengan grid 5 kolom di desktop (lg:grid lg:grid-cols-5)", () => {
      expect(locationContent).toContain("lg:grid lg:grid-cols-5");
      expect(locationContent).toContain("aspect-[3/4]");
    });

    it("memiliki modal Dialog pembesaran foto dengan DialogTitle dan DialogDescription", () => {
      expect(locationContent).toContain("Dialog");
      expect(locationContent).toContain("DialogContent");
      expect(locationContent).toContain("DialogHeader");
      expect(locationContent).toContain("DialogTitle");
      expect(locationContent).toContain("DialogDescription");
      expect(locationContent).toContain("setSelectedPhoto");
    });

    it("mengatur image sizes responsif pada galeri dan dialog foto", () => {
      expect(locationContent).toContain("(min-width: 1024px) 20vw, 150px");
      expect(locationContent).toContain("(max-width: 640px) 90vw, 384px");
    });
  });

  describe("Integrasi Halaman Beranda (app/(site)/page.tsx)", () => {
    it("merender DresscodeSection di dalam section #dresscode", () => {
      expect(pageContent).toContain('import { DresscodeSection }');
      expect(pageContent).toMatch(
        /<section[^>]*id="dresscode"[^>]*>[\s\S]*?<DresscodeSection[\s\S]*?<\/section>/
      );
    });

    it("merender LocationSection di dalam section #lokasi", () => {
      expect(pageContent).toContain('import { LocationSection }');
      expect(pageContent).toMatch(
        /<section[^>]*id="lokasi"[^>]*>[\s\S]*?<LocationSection[\s\S]*?settings={settings}[\s\S]*?<\/section>/
      );
    });
  });

  describe("Audit Kepatuhan Design System & Token Warna (PRD Bagian B)", () => {
    const filesToAudit = [
      { name: "dresscode-carousel.tsx", content: dresscodeContent },
      { name: "location-section.tsx", content: locationContent },
    ];

    it("tidak memuat kelas warna bawaan Tailwind terlarang (green-[2-9]00, emerald, dsb)", () => {
      const disallowedPatterns = [
        /\btext-green-[2-9]\d{2}\b/,
        /\bbg-green-[2-9]\d{2}\b/,
        /\bborder-green-[2-9]\d{2}\b/,
        /\b(?:text|bg|border)-emerald-\d{2,3}\b/,
        /\b(?:text|bg|border)-yellow-\d{2,3}\b/,
        /\b(?:text|bg|border)-teal-\d{2,3}\b/,
      ];

      filesToAudit.forEach(({ name, content }) => {
        disallowedPatterns.forEach((pattern) => {
          const match = content.match(pattern);
          expect(
            match,
            `File ${name} memuat kelas warna terlarang: ${match?.[0]}`
          ).toBeNull();
        });
      });
    });

    it("memakai aksen warna hijau resmi untuk ikon lokasi", () => {
      expect(locationContent).toContain("text-brand-green-text");
    });

    it("tidak merubah app/globals.css", () => {
      const globalsCss = fs.readFileSync(
        path.join(__dirname, "../app/globals.css"),
        "utf-8"
      );
      // Memastikan tidak ada token atau import liar
      expect(globalsCss).not.toContain("dresscode");
      expect(globalsCss).not.toContain("location");
    });
  });
});
