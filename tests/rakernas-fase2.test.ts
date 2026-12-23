import { describe, it, expect, vi } from "vitest";
import fs from "fs";
import path from "path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { HeroSection } from "../components/rakernas/hero";
import { DEFAULT_EVENT_SETTINGS } from "@/lib/event-settings";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/event-settings-server", () => ({ getEventSettings: async () => DEFAULT_EVENT_SETTINGS }));
vi.mock("@/lib/content/server", () => ({
  getDresscodeContent: async () => ({ items: [], note: null }),
  getVenueShowcaseContent: async () => ({
    facilityTitle: "Fasilitas Hotel",
    facilities: [],
    exploreTitle: "Jelajah Sekitar",
    exploreSubtitle: "",
    exploreItems: [],
    showJamRamai: false,
  }),
}));
import { generateMetadata } from "../app/(site)/page";
import { SITE_METADATA, NAV_ITEMS, EVENT_INFO } from "../content/rakernas";

describe("Fase 2 — Kerangka, Header, Hero (PRD Rakernas BMH)", () => {
  describe("Metadata Halaman (FR-13)", () => {
    it("menetapkan title mutlak 'Rapat Kerja BMH' tanpa kata 'Hidayatullah'", async () => {
      const metadata = await generateMetadata();
      expect(metadata.title).toEqual({ absolute: SITE_METADATA.title });
      expect(SITE_METADATA.title).toBe("Rapat Kerja BMH");
    });

    it("menetapkan description sesuai dengan tanggal dan lokasi acara", async () => {
      const metadata = await generateMetadata();
      expect(metadata.description).toContain("01–03 Desember 2026");
      expect(metadata.description).toContain("Hotel Luminor");
    });
  });

  describe("Struktur Kerangka Halaman S0–S8 (A.4 & B.5)", () => {
    const pageContent = fs.readFileSync(path.join(__dirname, "../app/(site)/page.tsx"), "utf-8");

    it("memuat seluruh section anchor yang ada di NAV_ITEMS dengan scroll-mt-20", () => {
      NAV_ITEMS.forEach((item) => {
        const anchorId = item.href.replace("#", "");
        expect(pageContent).toContain(`id="${anchorId}"`);
        expect(pageContent).toMatch(new RegExp(`id="${anchorId}"[^>]*scroll-mt-20`));
      });
    });

    it("menerapkan ritme latar per bagian sesuai desain terbaru", () => {
      expect(pageContent).toMatch(/<HeroSection\s+settings={settings}\s*\/>\s*\{\/\*[^}]*\*\/\}\s*<section\s+id="countdown"/);
      expect(pageContent).toMatch(/id="countdown"[^>]*bg-surface/);
      expect(pageContent).toMatch(/id="rundown"[^>]*bg-white/);
      expect(pageContent).toMatch(/id="dresscode"[^>]*bg-white/);
      expect(pageContent).toMatch(/id="lokasi"[^>]*bg-surface/);
      expect(pageContent).toMatch(/id="transportasi"[^>]*bg-surface/);
      expect(pageContent).toMatch(/id="tamu-undangan"[^>]*bg-surface/);
      expect(pageContent).toContain("<SiteFooter");
    });
  });

  describe("Site Header (S0)", () => {
    const headerContent = fs.readFileSync(
      path.join(__dirname, "../components/rakernas/site-header.tsx"),
      "utf-8"
    );

    it("menampilkan slot akun di navbar (tanpa link login statis di menu utama)", () => {
      expect(headerContent).toContain("actions={account}");
      expect(headerContent).not.toContain("/registrasi");
    });

    it("menggunakan logo public/logo-rakernas-nav.png dengan link ke beranda", () => {
      expect(headerContent).toContain("EVENT_INFO.logoSrc");
      expect(headerContent).toContain("href={homeLink}");
    });

    it("memiliki drawer (Sheet) untuk HP/tablet dengan trigger berukuran sentuh >= 44px (size-11)", () => {
      expect(headerContent).toContain("<Sheet");
      expect(headerContent).toContain("SheetTrigger");
      expect(headerContent).toContain("SheetContent");
      expect(headerContent).toContain("size-11"); // 44px
    });

    it("memiliki submenu Publikasi (DropdownMenu hover) di desktop", () => {
      expect(headerContent).toContain("DropdownMenuTrigger");
      expect(headerContent).toContain("DropdownMenuContent");
      expect(headerContent).toContain("openOnHover");
    });

    it("memiliki seluruh item menu dari NAV_MENU dengan tinggi minimal 44px", () => {
      expect(headerContent).toMatch(/min-h-(?:11|14|\[44px\])/);
      expect(headerContent).toContain("visibleNavMenu.map");
    });
  });

  describe("Hero Section (S1)", () => {
    const heroContent = fs.readFileSync(
      path.join(__dirname, "../components/rakernas/hero.tsx"),
      "utf-8"
    );

    const heroMarkup = renderToStaticMarkup(createElement(HeroSection));

    it("menampilkan judul H1, tema, tanggal, dan lokasi dari data acara terkini", () => {
      const title = heroMarkup.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)?.[1];
      expect(title?.replace(/<[^>]*>/g, "")).toBe(EVENT_INFO.title);
      expect(heroMarkup).toContain(EVENT_INFO.theme);
      expect(heroMarkup).toContain(EVENT_INFO.dateDays.replace(/\s*-\s*/, "–"));
      expect(heroMarkup).toContain(EVENT_INFO.dateMonthYear);
      expect(heroMarkup).toContain(EVENT_INFO.hotel);
      expect(heroMarkup).not.toContain("Semarang");
    });

    it("tidak memuat logo atau gambar pada hero", () => {
      expect(heroMarkup).not.toContain("<img");
      expect(heroMarkup).not.toContain(EVENT_INFO.logoSrc);
    });

    it("memiliki tombol lokasi ke Maps terkini dengan keamanan tautan eksternal", () => {
      expect(heroMarkup).toContain(`href="${EVENT_INFO.mapsUrl}"`);
      expect(heroMarkup).toContain("Lihat lokasi acara");
      expect(heroMarkup).toContain('target="_blank"');
      expect(heroMarkup).toContain('rel="noopener noreferrer"');
      expect(heroContent).toContain("styles.button");
    });
  });

  describe("Audit Design System (PRD B.9)", () => {
    const filesToAudit = [
      path.join(__dirname, "../app/(site)/page.tsx"),
      path.join(__dirname, "../components/rakernas/site-header.tsx"),
      path.join(__dirname, "../components/rakernas/hero.tsx"),
    ];

    it("tidak menggunakan warna bawaan Tailwind terlarang (green-*, emerald-*, yellow-*)", () => {
      const forbiddenColorRegex = /\b(green-[2-9]00|emerald-[0-9]+|yellow-[0-9]+)\b/;
      filesToAudit.forEach((filePath) => {
        const content = fs.readFileSync(filePath, "utf-8");
        expect(content).not.toMatch(forbiddenColorRegex);
      });
    });

    it("tidak memuat raw hex arbitrer di luar palet resmi BMH", () => {
      const allowedBrandHexes = new Set([
        "#04362f", "#095046", "#0b6355", "#073b33", "#1e7f62", "#4f7a72",
        "#f4f8f7", "#dce8e5", "#eef8f3", "#fff7e8", "#9a6a12", "#39ba87",
        "#ffffff", "#25d366", "#c2410c",
      ]);
      const rawHexRegex = /#[0-9a-fA-F]{3,6}\b/g;
      filesToAudit.forEach((filePath) => {
        const content = fs.readFileSync(filePath, "utf-8");
        const matches = (content.match(rawHexRegex) || []).map((m) => m.toLowerCase());
        const unknown = matches.filter((m) => !allowedBrandHexes.has(m));
        expect(unknown).toEqual([]);
      });
    });
  });
});
