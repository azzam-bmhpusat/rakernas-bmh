import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AppSidebar } from "@/components/admin/app-sidebar";
import { SidebarProvider } from "@/components/ui/sidebar";

const navigation = vi.hoisted(() => ({ pathname: "/dashboard" }));
vi.mock("next/navigation", () => ({ usePathname: () => navigation.pathname }));
vi.mock("@/app/admin/actions", () => ({ logoutAdmin: vi.fn() }));

const renderSidebar = (props = {}) => renderToStaticMarkup(
  createElement(SidebarProvider, null, createElement(AppSidebar, props)),
);

describe("Sidebar administrasi", () => {
  it("tetap memakai logo bawaan saat daerah memiliki logo acara sendiri", () => {
    const html = renderSidebar({ activeTenantSlug: "bali", activeTenantName: "BMH Bali", logoUrl: "/bali.webp" });
    expect(html).toContain("BMH Bali");
    expect(html).toContain("no-bg-white-logo.png");
    expect(html).not.toContain("bali.webp");
    expect(renderSidebar({ activeTenantSlug: "pusat" })).toContain("no-bg-white-logo.png");
    expect(renderSidebar({ isAllScope: true })).toContain("no-bg-white-logo.png");
  });

  it("Super Admin melihat seluruh menu termasuk QR Pusat, Videotron Aula, dan Buka Halaman Absen", () => {
    const html = renderSidebar({ isSuperAdmin: true });
    for (const href of [
      "/dashboard",
      "/monitoring-daerah",
      "/kelola-daerah",
      "/rekap-kehadiran",
      "/kelola-sesi-acara",
      "/kelola-konten/rundown",
      "/kelola-konten/dress-code",
      "/kelola-konten/fasilitas",
      "/kelola-konten/kamar-hotel",
      "/manajemen-user",
      "/pengaturan",
      "/admin/qr",
      "/admin/qr/live",
    ]) {
      expect(html).toContain(`href="${href}"`);
    }
    const links = [...html.matchAll(/<a\b[^>]*>/g)].map(([tag]) => tag);
    for (const href of ["/display", "/display-absen", "/admin/verifikasi-qr", "/absen"]) {
      const link = links.find((tag) => tag.includes(`href="${href}"`));
      expect(link).toContain('target="_blank"');
      expect(link).toContain('rel="noopener noreferrer"');
    }
    expect(html).not.toContain('href="/display-anatomy"');
    expect(html).toContain("Navigasi administrasi");
  });

  it("Admin Daerah menyembunyikan menu Pusat (/admin/qr, /admin/qr/live, Videotron Aula, Buka Halaman Absen)", () => {
    const html = renderSidebar({ isSuperAdmin: false, activeTenantSlug: "surabaya", activeTenantName: "BMH Jawa Timur" });
    for (const visible of [
      "/dashboard",
      "/rekap-kehadiran",
      "/scan-absen",
      "/kelola-konten/rundown",
      "/kelola-konten/dress-code",
      "/kelola-konten/fasilitas",
      "/kelola-konten/kamar-hotel",
      "/surabaya/display",
      "/admin/verifikasi-qr",
      "/manajemen-user",
    ]) {
      expect(html).toContain(`href="${visible}"`);
    }
    expect(html).not.toContain(">Administrasi<");
    const panels = [...html.matchAll(/data-slot="collapsible-panel"[\s\S]*?<\/div>/g)];
    expect(panels.some((m) => m[0].includes('href="/manajemen-user"'))).toBe(false);
    for (const hidden of ["/monitoring-daerah", "/kelola-daerah", "/admin/qr", "/admin/qr/live", "/display-absen", "/surabaya/display-absen", "/absen"]) {
      expect(html).not.toContain(`href="${hidden}"`);
    }
  });

  it("Informasi Kamar Hotel menjadi menu mandiri di antara Kelola Publikasi dan Kelola Konten", () => {
    navigation.pathname = "/kelola-konten/kamar-hotel";
    const html = renderSidebar({ isSuperAdmin: true });
    const panels = [...html.matchAll(/data-slot="collapsible-panel"[\s\S]*?<\/div>/g)];
    expect(panels.some((m) => m[0].includes('href="/kelola-konten/kamar-hotel"'))).toBe(false);
    const link = [...html.matchAll(/<a\b[^>]*>/g)].map(([t]) => t).find((t) => t.includes('href="/kelola-konten/kamar-hotel"'));
    expect(link).toContain('aria-current="page"');
    const at = (text: string) => html.indexOf(text);
    expect(at("Kelola Publikasi")).toBeLessThan(at("Informasi Kamar Hotel"));
    expect(at("Informasi Kamar Hotel")).toBeLessThan(at(">Kelola Konten<"));
    const kontenButton = [...html.matchAll(/<button\b[^>]*>[\s\S]*?<\/button>/g)]
      .map(([tag]) => tag)
      .find((tag) => tag.includes('data-slot="collapsible-trigger"') && tag.includes(">Kelola Konten<"));
    expect(kontenButton).toContain('aria-expanded="false"');
    navigation.pathname = "/dashboard";
  });

  it.each([
    ["/dashboard", "/dashboard"],
    ["/pengaturan", "/pengaturan"],
    ["/monitoring-daerah", "/monitoring-daerah"],
    ["/monitoring-daerah/jawa-timur", "/monitoring-daerah"],
    ["/admin/qr", "/admin/qr"],
    ["/admin/qr/live", "/admin/qr/live"],
    ["/manajemen-user/detail", "/manajemen-user"],
  ])("menandai satu menu aktif pada %s", (pathname, expectedHref) => {
    navigation.pathname = pathname;
    const activeLinks = [...renderSidebar({ isSuperAdmin: true }).matchAll(/<a\b[^>]*>/g)]
      .map(([tag]) => tag)
      .filter((tag) => tag.includes('aria-current="page"'));
    expect(activeLinks).toHaveLength(1);
    expect(activeLinks[0]).toContain(`href="${expectedHref}"`);
  });

  it("Dashboard dan Pengaturan menjadi menu mandiri di luar grup dropdown", () => {
    navigation.pathname = "/monitoring-daerah";
    const html = renderSidebar({ isSuperAdmin: true });
    const triggers = [...html.matchAll(/<button\b[^>]*data-slot="collapsible-trigger"[\s\S]*?<\/button>/g)].map(([t]) => t);
    expect(triggers.some((t) => t.includes("Administrasi") && t.includes('aria-expanded="true"'))).toBe(true);
    for (const href of ["/dashboard", "/pengaturan"]) {
      const idx = html.indexOf(`href="${href}"`);
      expect(idx).toBeGreaterThan(-1);
      const panels = [...html.matchAll(/data-slot="collapsible-panel"[\s\S]*?<\/div>/g)];
      expect(panels.some((m) => m[0].includes(`href="${href}"`))).toBe(false);
    }
    navigation.pathname = "/dashboard";
  });

  it("menampilkan statistik nol dan hanya menawarkan submenu sesi bila tersedia untuk Super Admin", () => {
    expect(renderSidebar({ isSuperAdmin: true })).not.toContain('aria-label="Daftar sesi Videotron Aula"');
    const html = renderSidebar({ isSuperAdmin: true, attendancesCount: 0, activeSessionsCount: 0, sessions: [{ id: 4, nama: "Pembukaan" }] });
    expect(html).toContain(">0</span>");
    expect(html).toContain(">0 Aktif</span>");
    expect(html).toContain('aria-label="Daftar sesi Videotron Aula"');
    expect(html).toContain('aria-expanded="false"');
  });

  it("urutan grup: Absensi, Kelola Publikasi, Kelola Konten, Videotron", () => {
    navigation.pathname = "/dashboard";
    const html = renderSidebar({ isSuperAdmin: true });
    const pos = ["Absensi", "Kelola Publikasi", "Kelola Konten", "Videotron"].map((l) => html.indexOf(`>${l}<`));
    expect(pos.every((i) => i > -1)).toBe(true);
    expect([...pos].sort((x, y) => x - y)).toEqual(pos);
  });

  it("merender 5 tema menu sebagai tombol dropdown dengan grup aktif terbuka", () => {
    const getGroupButton = (html: string, label: string) =>
      [...html.matchAll(/<button\b[^>]*>[\s\S]*?<\/button>/g)]
        .map(([tag]) => tag)
        .find((tag) => tag.includes(`data-slot="collapsible-trigger"`) && tag.includes(`>${label}<`));

    navigation.pathname = "/dashboard";
    const dashboardHtml = renderSidebar({ isSuperAdmin: true });
    expect(getGroupButton(dashboardHtml, "Administrasi")).toContain('aria-expanded="false"');
    expect(getGroupButton(dashboardHtml, "Absensi")).toContain('aria-expanded="false"');
    expect(getGroupButton(dashboardHtml, "Kelola Konten")).toContain('aria-expanded="false"');
    expect(getGroupButton(dashboardHtml, "Kelola Publikasi")).toContain('aria-expanded="false"');
    expect(getGroupButton(dashboardHtml, "Videotron")).toContain('aria-expanded="false"');

    navigation.pathname = "/rekap-kehadiran";
    const rekapHtml = renderSidebar({ isSuperAdmin: true });
    expect(getGroupButton(rekapHtml, "Administrasi")).toContain('aria-expanded="false"');
    expect(getGroupButton(rekapHtml, "Absensi")).toContain('aria-expanded="true"');

    navigation.pathname = "/kelola-konten/foto-galeri";
    const publikasiHtml = renderSidebar({ isSuperAdmin: true });
    expect(getGroupButton(publikasiHtml, "Kelola Publikasi")).toContain('aria-expanded="true"');
    expect(getGroupButton(publikasiHtml, "Kelola Konten")).toContain('aria-expanded="false"');

    navigation.pathname = "/kelola-konten/fasilitas";
    const kontenHtml = renderSidebar({ isSuperAdmin: true });
    expect(getGroupButton(kontenHtml, "Kelola Konten")).toContain('aria-expanded="true"');
    expect(getGroupButton(kontenHtml, "Kelola Publikasi")).toContain('aria-expanded="false"');

    navigation.pathname = "/dashboard";
  });
});
