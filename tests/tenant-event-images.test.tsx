import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_EVENT_SETTINGS } from "@/lib/event-settings";
import { toEventSettingsForm } from "@/lib/event-settings-validation";
import { pickPanitia } from "@/lib/panitia-url";
import { SiteFooter } from "@/components/rakernas/site-footer";
import { WhatsAppFloat } from "@/components/rakernas/whatsapp-float";
import { saveEventSettings } from "@/app/(admin)/pengaturan/actions";

const mocks = vi.hoisted(() => ({
  context: vi.fn(), update: vi.fn(), eq: vi.fn(), is: vi.fn(), single: vi.fn(),
  upload: vi.fn(), remove: vi.fn(), tag: vi.fn(), pathname: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/admin-context", () => ({ getAdminContext: mocks.context }));
vi.mock("next/cache", () => ({ updateTag: mocks.tag, revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: mocks.pathname }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => ({
      update: mocks.update, eq: mocks.eq, is: mocks.is, select() { return this; }, single: mocks.single,
    }),
    storage: { from: () => ({ upload: mocks.upload, remove: mocks.remove }) },
  }),
}));

const bali = { id: "bali-id", slug: "bali", isPusat: false };
const pusat = { id: "central-id", slug: "pusat", isPusat: true };
const values = toEventSettingsForm(DEFAULT_EVENT_SETTINGS);
const png = new File([readFileSync("public/logo-rakernas-nav.png")], "logo.png", { type: "image/png" });
const saved = { logo_id: "old-logo", whatsapp_photo_id: "old-photo" };

function form(tenantId: string, changes: { logo?: File | "reset"; whatsapp?: File | "reset" }) {
  const data = new FormData();
  data.set("tenantId", tenantId);
  for (const [key, value] of Object.entries(changes)) data.set(key, value);
  return data;
}

describe("Penyimpanan gambar per tenant", () => {
  afterEach(() => { vi.unstubAllEnvs(); });
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://test.supabase.co");
    mocks.context.mockResolvedValue({ activeTenant: bali, ownTenant: pusat });
    mocks.update.mockReturnThis();
    mocks.eq.mockReturnThis();
    mocks.is.mockReturnThis();
    mocks.upload.mockResolvedValue({ error: null });
    mocks.remove.mockResolvedValue({ error: null });
    mocks.single.mockResolvedValueOnce({ data: saved }).mockImplementation(async () => ({
      data: { tenant_id: bali.id, ...saved, ...mocks.update.mock.calls[0][0] },
    }));
  });

  it("stores separate unique files and removes the prior images only after the row update", async () => {
    const result = await saveEventSettings(values, form(bali.id, { logo: png, whatsapp: png }));
    expect(result.success).toBe(true);
    if (!result.success) return;
    const row = mocks.update.mock.calls[0][0];
    expect(row.logo_id).not.toEqual(row.whatsapp_photo_id);
    expect(mocks.eq).toHaveBeenCalledWith("tenant_id", bali.id);
    expect(mocks.eq).toHaveBeenCalledWith("logo_id", saved.logo_id);
    expect(mocks.eq).toHaveBeenCalledWith("whatsapp_photo_id", saved.whatsapp_photo_id);
    expect(mocks.upload).toHaveBeenCalledTimes(2);
    const [path, bytes, options] = mocks.upload.mock.calls[0];
    expect(path).toBe(`tenant-images/bali-id/logo/${row.logo_id}.webp`);
    expect(options).toMatchObject({ contentType: "image/webp", upsert: false });
    expect(bytes.toString("ascii", 8, 12)).toBe("WEBP");
    expect(result.settings.logoUrl).toContain(`/konten-media/${path}`);
    expect(result.settings.whatsappPhotoUrl).toContain(`/bali-id/whatsapp/${row.whatsapp_photo_id}.webp`);
    expect(mocks.remove).toHaveBeenCalledWith(["tenant-images/bali-id/logo/old-logo.webp", "tenant-images/bali-id/whatsapp/old-photo.webp"]);
    expect(mocks.remove.mock.invocationCallOrder[0]).toBeGreaterThan(mocks.single.mock.invocationCallOrder[1]);
    expect(mocks.tag).toHaveBeenCalledWith("event-panitia");
  });

  it("resets only the requested image", async () => {
    const reset = form(bali.id, { logo: "reset" });
    reset.set("imagesOnly", "1");
    const result = await saveEventSettings(values, reset);
    expect(result).toMatchObject({ success: true, settings: { whatsappPhotoUrl: expect.stringContaining("old-photo") } });
    expect(mocks.update).toHaveBeenCalledExactlyOnceWith({ logo_id: null });
    expect(mocks.remove).toHaveBeenCalledWith(["tenant-images/bali-id/logo/old-logo.webp"]);
    expect(mocks.upload).not.toHaveBeenCalled();
  });

  it("rejects a central logo upload and reset, including for super admin", async () => {
    mocks.context.mockResolvedValue({ activeTenant: pusat, ownTenant: pusat, isSuperAdmin: true });
    for (const logo of [png, "reset" as const]) {
      expect(await saveEventSettings(values, form(pusat.id, { logo }))).toMatchObject({ success: false, error: expect.stringContaining("Pusat") });
    }
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.upload).not.toHaveBeenCalled();
  });

  it("lets Pusat upload its own photo without touching the logo", async () => {
    mocks.context.mockResolvedValue({ activeTenant: pusat, ownTenant: pusat });
    mocks.single.mockReset().mockResolvedValue({ data: { tenant_id: pusat.id, logo_id: null, whatsapp_photo_id: null } });
    expect((await saveEventSettings(values, form(pusat.id, { whatsapp: png }))).success).toBe(true);
    expect(mocks.is).toHaveBeenCalledWith("whatsapp_photo_id", null);
    expect(mocks.upload.mock.calls[0][0]).toMatch(/^tenant-images\/central-id\/whatsapp\//);
    expect(mocks.update.mock.calls[0][0]).not.toHaveProperty("logo_id");
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it("rejects stale tabs, foreign tenant IDs and Semua Daerah before any upload", async () => {
    expect((await saveEventSettings(values, form("other", { whatsapp: png }))).success).toBe(false);
    mocks.context.mockResolvedValue({ activeTenant: null, ownTenant: pusat, isAllScope: true });
    expect((await saveEventSettings(values, form(pusat.id, { whatsapp: png }))).success).toBe(false);
    expect(mocks.upload).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it.each([
    new File(["broken"], "image.png", { type: "image/png" }),
    new File(["<svg/>"], "image.svg", { type: "image/svg+xml" }),
    new File([new Uint8Array(1_048_577)], "image.jpg", { type: "image/jpeg" }),
  ])("validates both images before uploading any files", async (whatsapp) => {
    expect((await saveEventSettings(values, form(bali.id, { logo: png, whatsapp }))).success).toBe(false);
    expect(mocks.upload).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("undoes the first upload when the second one fails", async () => {
    mocks.upload.mockResolvedValueOnce({ error: null }).mockResolvedValueOnce({ error: new Error() });
    expect((await saveEventSettings(values, form(bali.id, { logo: png, whatsapp: png }))).success).toBe(false);
    expect(mocks.remove).toHaveBeenCalledExactlyOnceWith([mocks.upload.mock.calls[0][0]]);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("cleans up only the new object when the settings update conflicts", async () => {
    mocks.single.mockResolvedValueOnce({ data: null, error: { code: "PGRST116" }, status: 406 });
    expect((await saveEventSettings(values, form(bali.id, { logo: png }))).success).toBe(false);
    expect(mocks.remove).toHaveBeenCalledExactlyOnceWith([mocks.upload.mock.calls[0][0]]);
    expect(mocks.tag).not.toHaveBeenCalled();
  });

  it("keeps both images if the connection drops before the database confirms its response", async () => {
    mocks.single.mockResolvedValueOnce({ data: null, error: { message: "network" }, status: 0 });
    expect((await saveEventSettings(values, form(bali.id, { logo: png }))).success).toBe(false);
    expect(mocks.remove).not.toHaveBeenCalled();
  });
});

describe("Identitas acara publik", () => {
  const contacts = {
    pusat: { href: "https://wa.me/628111", whatsappPhotoUrl: "/central.jpg" },
    bali: { href: "https://wa.me/628222", logoUrl: "/bali.webp", whatsappPhotoUrl: "/bali.jpg" },
    aceh: { href: "https://wa.me/628333" },
  };
  it("uses the URL before the account and keeps shared routes tied to the account", () => {
    expect(pickPanitia(contacts, "/bali", "aceh")).toBe(contacts.bali);
    expect(pickPanitia(contacts, "/bali/form", "aceh")).toBe(contacts.bali);
    expect(pickPanitia(contacts, "/", "bali")).toBe(contacts.pusat);
    expect(pickPanitia(contacts, "/profile", "bali")).toBe(contacts.bali);
    expect(pickPanitia(contacts, "/profile", null)).toBe(contacts.pusat);
    expect(pickPanitia(contacts, "/unknown", "bali")).not.toHaveProperty("whatsappPhotoUrl");
  });

  it("keeps the original popup picture for regions without a photo even if Pusat uploaded one", () => {
    mocks.pathname.mockReturnValue("/aceh");
    const render = () => renderToStaticMarkup(<WhatsAppFloat hrefs={contacts} />).replaceAll("%2F", "/");
    expect(render()).toContain("/whatsapp-popup.jpeg");
    expect(render()).not.toContain("/central.jpg");
    mocks.pathname.mockReturnValue("/bali/form");
    expect(render()).toContain("/bali.jpg");
    expect(render()).toContain("https://wa.me/628222");
    expect(render()).toContain("Rapat%20Kerja");
  });

  it("uses one logo on the regional home page, shared pages and registration form", () => {
    const settings = { ...DEFAULT_EVENT_SETTINGS, logoUrl: contacts.bali.logoUrl };
    for (const props of [{ showNav: false }, { isDaerah: true }, { isDaerah: true, showNav: false, rakerwilForm: true }]) {
      const html = renderToStaticMarkup(<SiteFooter settings={settings} {...props} />).replaceAll("%2F", "/");
      expect(html).toContain("/bali.webp");
      expect(html).not.toContain("/no-bg-white-logo.png");
    }
    expect(renderToStaticMarkup(<SiteFooter />)).toContain("light-logo-dark-bg.png");
  });
});
