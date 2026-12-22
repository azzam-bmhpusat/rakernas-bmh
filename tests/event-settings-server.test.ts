import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_EVENT_SETTINGS } from "@/lib/event-settings";
import { eventSettingsToRow } from "@/lib/event-settings-validation";

const mocks = vi.hoisted(() => ({ single: vi.fn(), contacts: vi.fn(), tag: vi.fn(), life: vi.fn() }));
const PUSAT = { id: "pusat-tenant", slug: "pusat", nama: "BMH Pusat (Nasional)", kota: "Jakarta", isPusat: true, isActive: true };
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ cacheTag: mocks.tag, cacheLife: mocks.life }));
vi.mock("@/lib/tenant-server", () => ({ getPusatTenant: async () => PUSAT }));
vi.mock("@/lib/supabase/server", () => ({
  createPublicServerClient: () => ({ from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mocks.single, single: mocks.single }) }) }) }),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({ from: () => ({ select: () => ({
    eq: (column: string) => column === "tenants.is_active" ? mocks.contacts() : { maybeSingle: mocks.single, single: mocks.single },
  }) }) }),
}));
import { getEventSettings, getPanitiaUrlMap, readEventSettings } from "@/lib/event-settings-server";

describe("public settings reader", () => {
  beforeEach(() => { vi.clearAllMocks(); });
  afterEach(() => { vi.unstubAllEnvs(); });
  it("uses the same tenant-scoped files in settings, the footer, the navbar and the WhatsApp popup", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://test.supabase.co");
    const row = {
      ...eventSettingsToRow(DEFAULT_EVENT_SETTINGS),
      tenant_id: "region-id", logo_id: "logo", whatsapp_photo_id: "photo",
    };
    mocks.single.mockResolvedValue({ data: row });
    mocks.contacts.mockResolvedValue({ data: [
      { ...row, tenants: { slug: "bali", is_pusat: false } },
      { ...row, tenant_id: PUSAT.id, tenants: [{ slug: "pusat", is_pusat: true }] },
    ] });
    const map = await getPanitiaUrlMap();
    const images = {
      logoUrl: "https://test.supabase.co/storage/v1/object/public/konten-media/tenant-images/region-id/logo/logo.webp",
      whatsappPhotoUrl: "https://test.supabase.co/storage/v1/object/public/konten-media/tenant-images/region-id/whatsapp/photo.webp",
    };
    expect(map.bali).toEqual({ ...images, href: DEFAULT_EVENT_SETTINGS.footerUrl });
    expect(map.pusat).not.toHaveProperty("logoUrl");
    expect(map.pusat.whatsappPhotoUrl).toContain("/pusat-tenant/whatsapp/photo.webp");
    expect(await getEventSettings("region-id")).toMatchObject(images);
    expect((await readEventSettings("region-id")).settings).toMatchObject(images);
    expect(mocks.tag).toHaveBeenCalledWith("event-settings", "event-panitia");
  });
  it("returns stored data with a shared cache tag", async () => {
    mocks.single.mockResolvedValue({ data: eventSettingsToRow({ ...DEFAULT_EVENT_SETTINGS, venueName: "Tempat Baru" }), error: null });
    expect((await getEventSettings()).venueName).toBe("Tempat Baru");
    expect(mocks.tag).toHaveBeenCalledWith("event-settings", "event-settings:pusat-tenant");
    expect(mocks.life).toHaveBeenCalled();
  });
  it.each([
    { data: null, error: { message: "table missing" } },
    { data: { venue_name: "incomplete" }, error: null },
  ])("falls back for home but gives admin an explicit error", async (response) => {
    mocks.single.mockResolvedValue(response);
    expect(await readEventSettings()).toEqual({ settings: DEFAULT_EVENT_SETTINGS, error: expect.stringContaining("migrasi pengaturan acara") });
  });
  it("recovers after the database becomes available and reads again", async () => {
    mocks.single.mockRejectedValueOnce(new Error("network"));
    expect((await readEventSettings()).error).not.toBeNull();
    mocks.single.mockResolvedValue({ data: eventSettingsToRow(DEFAULT_EVENT_SETTINGS), error: null });
    expect((await readEventSettings()).error).toBeNull();
  });
});
