import { beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DEFAULT_EVENT_SETTINGS } from "@/lib/event-settings";
import { DRESSCODE_DATA, JAKARTA_EXPLORE_GALLERY, LOCATION_DATA } from "@/content/rakernas";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({ settings: vi.fn(), read: vi.fn(), getUser: vi.fn(), rpc: vi.fn(), redirect: vi.fn() }));
const PUSAT = { id: "pusat-tenant", slug: "pusat", nama: "BMH Pusat (Nasional)", kota: "Jakarta", isPusat: true, isActive: true };
vi.mock("@/lib/event-settings-server", () => ({ getEventSettings: mocks.settings, readEventSettings: mocks.read }));
vi.mock("@/lib/content/server", () => ({
  getDresscodeContent: async () => ({ items: DRESSCODE_DATA, note: "Songkok Nasional di setiap sesi" }),
  getVenueShowcaseContent: async () => ({
    facilityTitle: "Fasilitas Hotel",
    facilities: LOCATION_DATA.gallery,
    exploreTitle: "Jelajah Sekitar Blok M",
    exploreSubtitle: "Blok M, Jakarta Selatan",
    exploreItems: JAKARTA_EXPLORE_GALLERY,
    showJamRamai: true,
  }),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { getUser: mocks.getUser }, rpc: mocks.rpc }) }));
vi.mock("@/lib/auth/admin-context", () => ({
  getAdminContext: async () => {
    const { data: { user }, error } = await mocks.getUser();
    if (error || !user) return null;
    const { data: ok } = await mocks.rpc("is_admin");
    if (!ok) return null;
    return { user, isSuperAdmin: true, ownTenant: PUSAT, activeTenant: PUSAT, activeTenantId: PUSAT.id, isAllScope: false, allTenants: [PUSAT] };
  },
}));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }), redirect: mocks.redirect }));
vi.mock("@/app/(admin)/pengaturan/actions", () => ({ saveEventSettings: vi.fn() }));
import HomePage, { generateMetadata } from "@/app/(site)/page";
import { RundownSection } from "@/components/rakernas/rundown-tabs";
import { PengaturanContent } from "@/app/(admin)/pengaturan/page";
import { EventSettingsForm } from "@/components/admin/event-settings-form";

describe("event settings integration", () => {
  const settings = {
    ...DEFAULT_EVENT_SETTINGS, venueName: "Gedung Pertemuan Baru", venueAddress: "Jalan Contoh Nomor 10",
    mapsUrl: "https://maps.google.com/?q=-7,110", latitude: -7, longitude: 110,
    startsAt: "2026-12-31T23:30:00+07:00", endDate: "2027-01-04", endsAt: "2027-01-04T15:00:00+07:00",
    footerUrl: "https://wa.me/6281234567899",
  };
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.settings.mockResolvedValue(settings);
    mocks.read.mockResolvedValue({ settings, error: null });
    mocks.getUser.mockResolvedValue({ data: { user: { id: "admin" } }, error: null });
    mocks.rpc.mockResolvedValue({ data: true, error: null });
    mocks.redirect.mockImplementation(() => { throw new Error("NEXT_REDIRECT"); });
  });

  it("propagates a stored venue, map, schedule and footer link through home and metadata", async () => {
    const html = renderToStaticMarkup(await HomePage());
    expect(html).toContain("31 Desember 2026–04 Januari 2027");
    expect(html).toContain("31 Desember 2026, 23.30 WIB");
    expect(html).toContain("Jalan Contoh Nomor 10");
    expect(html).toContain("Peta lokasi Gedung Pertemuan Baru");
    expect(html).toContain(`href="${settings.footerUrl}"`);
    expect(html.match(/Gedung Pertemuan Baru/g)!.length).toBeGreaterThanOrEqual(6);
    expect(html.match(/href="https:\/\/maps.google.com\//g)!.length).toBeGreaterThanOrEqual(2);
    const rundownHtml = renderToStaticMarkup(createElement(RundownSection, { startsAt: settings.startsAt, endDate: settings.endDate }));
    expect(rundownHtml).toContain("01 Jan");
    expect(rundownHtml).toContain("02 Jan");
    expect(rundownHtml).not.toContain("03 Jan");
    expect(html.replace(/<[^>]+>/g, "")).toContain("Rapat Kerja Nasional BMH 2027");
    const metadata = await generateMetadata();
    expect(metadata.description).toContain("31 Desember 2026–04 Januari 2027 di Gedung Pertemuan Baru");
    expect(metadata.description).toContain(settings.venueAddress);
  });

  it("shows a single date and only the first built-in agenda for one day", async () => {
    const oneDay = { ...settings, endDate: "2026-12-31", endsAt: null };
    mocks.settings.mockResolvedValue(oneDay);
    expect((await generateMetadata()).description).toContain("31 Desember 2026 di Gedung Pertemuan Baru");
    const html = renderToStaticMarkup(createElement(RundownSection, { startsAt: oneDay.startsAt, endDate: oneDay.endDate }));
    expect(html).toContain("31 Des");
    expect(html).not.toContain("01 Jan");
    expect(html).not.toContain("tiga hari");
  });

  it("denies the settings page to anonymous users before loading settings", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: null });
    await expect(PengaturanContent()).rejects.toThrow("NEXT_REDIRECT");
    expect(mocks.redirect).toHaveBeenCalledWith("/login");
    expect(mocks.read).not.toHaveBeenCalled();
  });

  it("denies the settings page to logged-in accounts without the admin role", async () => {
    mocks.rpc.mockResolvedValue({ data: false, error: null });
    await expect(PengaturanContent()).rejects.toThrow("NEXT_REDIRECT");
    expect(mocks.redirect).toHaveBeenCalledWith("/login");
    expect(mocks.read).not.toHaveBeenCalled();
  });

  it("loads current persisted settings for an authenticated admin on every visit", async () => {
    const element = await PengaturanContent();
    expect(element.props.initialSettings).toEqual(settings);
    mocks.read.mockResolvedValueOnce({ settings: { ...settings, venueName: "Hasil Simpan Terbaru" }, error: null });
    const reloaded = await PengaturanContent();
    expect(reloaded.props.initialSettings.venueName).toBe("Hasil Simpan Terbaru");
    expect(reloaded.key).not.toBe(element.key);
  });

  it("resets the form draft when a failed read recovers after refresh", async () => {
    mocks.read.mockResolvedValueOnce({ settings: DEFAULT_EVENT_SETTINGS, error: "Database tidak tersedia" });
    const unavailable = await PengaturanContent();
    const recovered = await PengaturanContent();
    expect(unavailable.props.loadError).toBeTruthy();
    expect(recovered.props.loadError).toBeNull();
    expect(recovered.props.initialSettings).toEqual(settings);
    expect(recovered.key).not.toBe(unavailable.key);
  });

  it("shows an editable finish date bounded by the start date and an optional finish time", () => {
    const html = renderToStaticMarkup(createElement(EventSettingsForm, { initialSettings: settings, tenantId: PUSAT.id }));
    for (const field of ["venueName", "venueAddress", "mapsUrl", "latitude", "longitude", "footerUrl", "startsAtLocal", "endDate", "endTime"]) {
      expect(html).toContain(`for="${field}"`);
      expect(html).toContain(`id="${field}"`);
    }
    const input = html.match(/<input[^>]*id="endDate"[^>]*>/)?.[0];
    expect(input).toContain('type="date"');
    expect(input).toContain('min="2026-12-31"');
    expect(input).toContain('value="2027-01-04"');
    expect(input).not.toMatch(/\s(?:readonly|disabled)=/i);
    expect(html).not.toContain("Tanggal selesai (otomatis)");
    expect(html).toContain("00.00 WIB pada hari berikutnya");
    expect(html).toContain('value="2026-12-31T23:30"');
    expect(html).toContain('value="15:00"');
    expect(html).toContain("WIB (UTC+7)");
    expect(html).toContain("Simpan Pengaturan");
  });

  it("offers one logo to regions, only a WhatsApp photo to Pusat, and neither for all regions", () => {
    const render = (isPusat: boolean, isAllScope = false) => renderToStaticMarkup(
      createElement(EventSettingsForm, { initialSettings: settings, tenantId: isPusat ? PUSAT.id : "bali", isPusat, isAllScope }),
    );
    const region = render(false);
    expect(region.match(/type="file"/g)).toHaveLength(2);
    expect(region).toContain("File logo acara");
    expect(region).toContain("File foto popup WhatsApp");
    expect(region).toContain("Pratinjau logo di Navbar");
    expect(region).toContain("Pratinjau logo di Footer");
    expect(region).not.toMatch(/sidebar admin/i);
    const pusat = render(true);
    expect(pusat).not.toContain("File logo acara");
    expect(pusat).toContain("File foto popup WhatsApp");
    expect(render(true, true)).not.toContain('type="file"');
  });

  it("blocks save and shows an explicit load error when migration/read fails", () => {
    const html = renderToStaticMarkup(createElement(EventSettingsForm, { initialSettings: settings, tenantId: PUSAT.id, loadError: "Database belum tersedia" }));
    expect(html).toContain('role="alert"');
    expect(html).toContain("Database belum tersedia");
    expect(html).toMatch(/<fieldset[^>]*disabled=""/);
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*disabled=""/);
    expect(html).not.toContain("berhasil disimpan");
  });
});
