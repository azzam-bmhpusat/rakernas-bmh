import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_HOTEL_HERO_PRIMARY,
  DEFAULT_HOTEL_HERO_SECONDARY,
  hotelHeroImagePath,
} from "@/lib/hotel-hero-images";
import { HotelHeroImagesForm } from "@/components/admin/hotel-hero-images-form";
import { HotelHero } from "@/components/rakernas/hotel-info";
import { saveHotelHeroImages } from "@/app/(admin)/kelola-konten/actions";

const mocks = vi.hoisted(() => ({
  context: vi.fn(),
  maybeSingle: vi.fn(),
  upsert: vi.fn(),
  update: vi.fn(),
  eq: vi.fn(),
  is: vi.fn(),
  single: vi.fn(),
  upload: vi.fn(),
  remove: vi.fn(),
  tag: vi.fn(),
  revalidate: vi.fn(),
  memberAccess: vi.fn(),
  hotelContent: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/admin-context", () => ({ getAdminContext: mocks.context }));
vi.mock("next/cache", () => ({ updateTag: mocks.tag, revalidatePath: mocks.revalidate }));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
  usePathname: () => "/informasi-kamar-hotel",
}));
vi.mock("@/lib/auth/member-access", () => ({ checkMemberAccess: mocks.memberAccess }));
vi.mock("@/lib/content/server", () => ({ getHotelContent: mocks.hotelContent }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: "u1" } } }) } }),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => ({
      select() {
        return this;
      },
      eq: mocks.eq,
      is: mocks.is,
      upsert: mocks.upsert,
      update: mocks.update,
      maybeSingle: mocks.maybeSingle,
      single: mocks.single,
    }),
    storage: { from: () => ({ upload: mocks.upload, remove: mocks.remove }) },
  }),
}));

const bali = { id: "bali-id", slug: "bali", nama: "BMH Bali", isPusat: false, isActive: true };
const pusat = { id: "central-id", slug: "pusat", nama: "BMH Pusat (Nasional)", isPusat: true, isActive: true };
const validPng = new File([readFileSync("public/logo-rakernas-nav.png")], "hero.png", { type: "image/png" });
const existingIds = { hotel_hero_primary_id: "old-primary", hotel_hero_secondary_id: "old-secondary" };

function buildForm(tenantId: string, slots: { primary?: File | "reset"; secondary?: File | "reset" }) {
  const fd = new FormData();
  fd.set("tenantId", tenantId);
  if (slots.primary !== undefined) fd.set("primary", slots.primary);
  if (slots.secondary !== undefined) fd.set("secondary", slots.secondary);
  return fd;
}

describe("saveHotelHeroImages (semua tenant)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://test.supabase.co");
    mocks.context.mockResolvedValue({ activeTenant: bali, ownTenant: pusat });
    mocks.eq.mockReturnThis();
    mocks.is.mockReturnThis();
    mocks.update.mockReturnThis();
    mocks.upsert.mockResolvedValue({ error: null });
    mocks.upload.mockResolvedValue({ error: null });
    mocks.remove.mockResolvedValue({ error: null });
    mocks.maybeSingle.mockResolvedValue({ data: existingIds, error: null });
    mocks.single.mockImplementation(async () => ({
      data: { tenant_id: bali.id, ...existingIds, ...mocks.update.mock.calls[0][0] },
      error: null,
      status: 200,
    }));
  });

  it("uploads both hero images as WebP for regional tenant and removes replaced files after DB update", async () => {
    const res = await saveHotelHeroImages(buildForm(bali.id, { primary: validPng, secondary: validPng }));
    expect(res.success).toBe(true);
    if (!res.success) return;

    const patch = mocks.update.mock.calls[0][0];
    expect(patch.hotel_hero_primary_id).toBeTruthy();
    expect(patch.hotel_hero_secondary_id).toBeTruthy();
    expect(patch.hotel_hero_primary_id).not.toBe(patch.hotel_hero_secondary_id);

    expect(mocks.eq).toHaveBeenCalledWith("tenant_id", bali.id);
    expect(mocks.eq).toHaveBeenCalledWith("hotel_hero_primary_id", "old-primary");
    expect(mocks.eq).toHaveBeenCalledWith("hotel_hero_secondary_id", "old-secondary");

    expect(mocks.upload).toHaveBeenCalledTimes(2);
    const [p1, b1, o1] = mocks.upload.mock.calls[0];
    const [p2, b2] = mocks.upload.mock.calls[1];
    expect(p1).toBe(hotelHeroImagePath(bali.id, "primary", patch.hotel_hero_primary_id));
    expect(p2).toBe(hotelHeroImagePath(bali.id, "secondary", patch.hotel_hero_secondary_id));
    expect(o1).toMatchObject({ contentType: "image/webp", upsert: false });
    expect(b1.toString("ascii", 8, 12)).toBe("WEBP");
    expect(b2.toString("ascii", 8, 12)).toBe("WEBP");

    expect(res.heroImages.primaryUrl).toContain(`/konten-media/${p1}`);
    expect(res.heroImages.secondaryUrl).toContain(`/konten-media/${p2}`);
    expect(mocks.remove).toHaveBeenCalledWith([
      hotelHeroImagePath(bali.id, "primary", "old-primary"),
      hotelHeroImagePath(bali.id, "secondary", "old-secondary"),
    ]);
    expect(mocks.remove.mock.invocationCallOrder[0]).toBeGreaterThan(
      mocks.single.mock.invocationCallOrder[0],
    );
    expect(mocks.tag).toHaveBeenCalledWith(`content-hotel:${bali.id}`);
  });

  it("also allows BMH Pusat to upload both hero images (no Pusat lock)", async () => {
    mocks.context.mockResolvedValue({ activeTenant: pusat, ownTenant: pusat });
    mocks.maybeSingle.mockResolvedValueOnce({ data: null, error: null });
    mocks.single.mockImplementation(async () => ({
      data: { tenant_id: pusat.id, hotel_hero_primary_id: null, hotel_hero_secondary_id: null, ...mocks.update.mock.calls[0][0] },
      error: null,
      status: 200,
    }));

    const res = await saveHotelHeroImages(buildForm(pusat.id, { primary: validPng, secondary: validPng }));
    expect(res.success).toBe(true);
    expect(mocks.upsert).toHaveBeenCalledTimes(1);
    expect(mocks.is).toHaveBeenCalledWith("hotel_hero_primary_id", null);
    expect(mocks.is).toHaveBeenCalledWith("hotel_hero_secondary_id", null);
    expect(mocks.upload.mock.calls[0][0]).toMatch(/^hotel-hero\/central-id\/primary\//);
    expect(mocks.upload.mock.calls[1][0]).toMatch(/^hotel-hero\/central-id\/secondary\//);
    expect(mocks.tag).toHaveBeenCalledWith(`content-hotel:${pusat.id}`);
    expect(mocks.tag).toHaveBeenCalledWith("content-hotel");
  });

  it("resets only the requested slot without touching the other slot", async () => {
    const res = await saveHotelHeroImages(buildForm(bali.id, { primary: "reset" }));
    expect(res).toMatchObject({
      success: true,
      heroImages: { secondaryUrl: expect.stringContaining("old-secondary") },
    });
    expect(mocks.update).toHaveBeenCalledExactlyOnceWith({ hotel_hero_primary_id: null });
    expect(mocks.remove).toHaveBeenCalledWith([hotelHeroImagePath(bali.id, "primary", "old-primary")]);
    expect(mocks.upload).not.toHaveBeenCalled();
  });

  it("rejects mismatched tenantId (stale tab) before touching storage or DB", async () => {
    const res = await saveHotelHeroImages(buildForm("other-tenant", { primary: validPng }));
    expect(res.success).toBe(false);
    expect(mocks.upload).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it.each([
    new File(["broken"], "image.png", { type: "image/png" }),
    new File(["<svg/>"], "image.svg", { type: "image/svg+xml" }),
    new File([new Uint8Array(1_048_577)], "image.jpg", { type: "image/jpeg" }),
  ])("validates both slots before uploading any file", async (badFile) => {
    const res = await saveHotelHeroImages(buildForm(bali.id, { primary: validPng, secondary: badFile }));
    expect(res.success).toBe(false);
    expect(mocks.upload).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("rolls back the first upload if the second upload fails", async () => {
    mocks.upload.mockResolvedValueOnce({ error: null }).mockResolvedValueOnce({ error: new Error("storage") });
    const res = await saveHotelHeroImages(buildForm(bali.id, { primary: validPng, secondary: validPng }));
    expect(res.success).toBe(false);
    expect(mocks.remove).toHaveBeenCalledExactlyOnceWith([mocks.upload.mock.calls[0][0]]);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("cleans up uploaded files on 4xx conflict and preserves them on network drop (status 0)", async () => {
    mocks.single.mockResolvedValueOnce({ data: null, error: { code: "PGRST116" }, status: 406 });
    expect((await saveHotelHeroImages(buildForm(bali.id, { primary: validPng }))).success).toBe(false);
    expect(mocks.remove).toHaveBeenCalledExactlyOnceWith([mocks.upload.mock.calls[0][0]]);

    mocks.remove.mockClear();
    mocks.single.mockResolvedValueOnce({ data: null, error: { message: "network" }, status: 0 });
    expect((await saveHotelHeroImages(buildForm(bali.id, { primary: validPng }))).success).toBe(false);
    expect(mocks.remove).not.toHaveBeenCalled();
  });
});

describe("HotelHeroImagesForm & HotelHero", () => {
  it("renders 2 file inputs, previews, and save button in admin form", () => {
    const html = renderToStaticMarkup(
      <HotelHeroImagesForm tenantId={bali.id} tenantName={bali.nama} initial={{}} />,
    );
    expect(html.match(/type="file"/g)).toHaveLength(2);
    expect(html).toContain("File gambar hero utama kamar hotel");
    expect(html).toContain("File gambar hero sekunder kamar hotel");
    expect(html).toContain("Simpan Gambar Hero");
  });

  it("renders custom hero images when configured and falls back to defaults when absent", async () => {
    mocks.memberAccess.mockResolvedValue({ user: { id: "u1" }, tenantId: bali.id, tenant: bali });
    mocks.hotelContent.mockResolvedValueOnce({
      kamar: [],
      info: [],
      kontak: null,
      heroImages: { primaryUrl: "/custom-primary.webp", secondaryUrl: "/custom-secondary.webp" },
    });
    const customHtml = renderToStaticMarkup(await HotelHero({ title: "Informasi Kamar Hotel" })).replaceAll("%2F", "/");
    expect(customHtml).toContain("/custom-primary.webp");
    expect(customHtml).toContain("/custom-secondary.webp");
    expect(customHtml).toContain("Rapat Kerja BMH");

    mocks.hotelContent.mockResolvedValueOnce({
      kamar: [],
      info: [],
      kontak: null,
      heroImages: {},
    });
    const fallbackHtml = renderToStaticMarkup(await HotelHero({ title: "Informasi Kamar Hotel" })).replaceAll("%2F", "/");
    expect(fallbackHtml).toContain(DEFAULT_HOTEL_HERO_PRIMARY);
    expect(fallbackHtml).toContain(DEFAULT_HOTEL_HERO_SECONDARY);
  });
});
