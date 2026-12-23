import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MemberAccess } from "@/lib/auth/member-access";
import type { RundownDayView } from "@/lib/content/schema";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  connection: vi.fn(async () => undefined),
  checkMemberAccess: vi.fn<() => Promise<MemberAccess>>(),
  getRundownDays: vi.fn<(tenantId?: string | null) => Promise<RundownDayView[]>>(),
  getEventSettings: vi.fn<(tenantId?: string | null) => Promise<{
    startsAt: string;
    endDate: string;
    endsAt: string;
    venueName: string;
    venueAddress: string;
    mapsUrl: string;
    footerUrl: string;
    eventName?: string | null;
  }>>(),
}));

vi.mock("next/server", () => ({
  connection: mocks.connection,
}));

vi.mock("@/lib/auth/member-access", () => ({
  checkMemberAccess: mocks.checkMemberAccess,
}));

vi.mock("@/lib/content/server", () => ({
  getRundownDays: mocks.getRundownDays,
}));

vi.mock("@/lib/event-settings-server", () => ({
  getEventSettings: mocks.getEventSettings,
}));

import { RundownSlot } from "@/components/rakernas/rundown-slot";

const PUSAT_TENANT = {
  id: "11111111-1111-4111-8111-111111111111",
  slug: "pusat",
  nama: "BMH Pusat (Nasional)",
  kota: "Jakarta",
  isPusat: true,
  isActive: true,
};

const JATIM_TENANT = {
  id: "22222222-2222-4222-8222-222222222222",
  slug: "jawa-timur",
  nama: "BMH Jawa Timur",
  kota: "Surabaya",
  isPusat: false,
  isActive: true,
};

const BASE_SETTINGS = {
  startsAt: "2026-12-01T10:00:00+07:00",
  endDate: "2026-12-03",
  endsAt: "2026-12-03T12:00:00+07:00",
  venueName: "Hotel Luminor",
  venueAddress: "Jakarta",
  mapsUrl: "https://maps.example.com",
  footerUrl: "https://wa.me/6289517795206",
  eventName: null,
};

const PUSAT_RUNDOWN: RundownDayView[] = [
  {
    id: 1,
    dayNumber: 1,
    label: "Hari 1",
    tanggal: "2026-12-01",
    urutan: 1,
    items: [
      {
        id: 101,
        dayId: 1,
        time: "09.00 - 10.00",
        title: "Pembukaan Rakernas Nasional Pusat",
        urutan: 1,
      },
    ],
  },
];

const JATIM_RUNDOWN: RundownDayView[] = [
  {
    id: 2,
    dayNumber: 1,
    label: "Hari 1",
    tanggal: "2026-12-15",
    urutan: 1,
    items: [
      {
        id: 201,
        dayId: 2,
        time: "08.00 - 09.30",
        title: "Rakerwil Khusus BMH Jawa Timur",
        urutan: 1,
      },
    ],
  },
];

describe("RundownSlot auth gate & regional scoping", () => {
  beforeEach(() => {
    mocks.connection.mockClear();
    mocks.checkMemberAccess.mockReset();
    mocks.getRundownDays.mockReset();
    mocks.getEventSettings.mockReset();
    mocks.getEventSettings.mockResolvedValue(BASE_SETTINGS);
  });

  it("menampilkan pesan 'Login untuk melihat Rundown Acara' dan tidak mengambil data saat belum login", async () => {
    mocks.checkMemberAccess.mockResolvedValue({
      user: null,
      isAdmin: false,
      isSuperAdmin: false,
      status: "login",
      profile: null,
      tenantId: null,
      tenant: null,
      memberships: [],
      primaryTenantId: null,
      hasPusatMembership: false,
    });

    const element = await RundownSlot(BASE_SETTINGS);
    const html = renderToStaticMarkup(element);

    expect(mocks.connection).toHaveBeenCalledOnce();
    expect(mocks.getRundownDays).not.toHaveBeenCalled();
    expect(html).toContain("Login untuk melihat Rundown Acara");
    expect(html).toContain('href="/login?next=%2F%23rundown"');
    expect(html).not.toContain("Pembukaan Rakernas Nasional Pusat");
    expect(html).not.toContain("Kedatangan peserta di lobi utama hotel");
  });

  it("menampilkan rundown pusat ketika user pusat sudah login", async () => {
    mocks.checkMemberAccess.mockResolvedValue({
      user: { id: "user-pusat" } as MemberAccess["user"],
      isAdmin: false,
      isSuperAdmin: false,
      status: "ok",
      profile: null,
      tenantId: PUSAT_TENANT.id,
      tenant: PUSAT_TENANT,
      memberships: [{ tenant: PUSAT_TENANT, role: "peserta", isPrimary: true }],
      primaryTenantId: PUSAT_TENANT.id,
      hasPusatMembership: true,
    });
    mocks.getRundownDays.mockResolvedValue(PUSAT_RUNDOWN);

    const element = await RundownSlot(BASE_SETTINGS);
    const html = renderToStaticMarkup(element);

    expect(mocks.getRundownDays).toHaveBeenCalledWith(PUSAT_TENANT.id);
    expect(html).toContain("Pembukaan Rakernas Nasional Pusat");
    expect(html).not.toContain("Login untuk melihat Rundown Acara");
  });

  it("menampilkan rundown daerahnya masing-masing ketika user daerah sudah login", async () => {
    mocks.checkMemberAccess.mockResolvedValue({
      user: { id: "user-jatim" } as MemberAccess["user"],
      isAdmin: false,
      isSuperAdmin: false,
      status: "ok",
      profile: null,
      tenantId: JATIM_TENANT.id,
      tenant: JATIM_TENANT,
      memberships: [{ tenant: JATIM_TENANT, role: "peserta", isPrimary: true }],
      primaryTenantId: JATIM_TENANT.id,
      hasPusatMembership: false,
    });
    mocks.getEventSettings.mockResolvedValue({
      ...BASE_SETTINGS,
      startsAt: "2026-12-15T08:00:00+07:00",
      endDate: "2026-12-15",
      endsAt: "2026-12-15T12:00:00+07:00",
      eventName: "Rapat Kerja Wilayah Jawa Timur",
    });
    mocks.getRundownDays.mockResolvedValue(JATIM_RUNDOWN);

    const element = await RundownSlot(BASE_SETTINGS);
    const html = renderToStaticMarkup(element);

    expect(mocks.getEventSettings).toHaveBeenCalledWith(JATIM_TENANT.id);
    expect(mocks.getRundownDays).toHaveBeenCalledWith(JATIM_TENANT.id);
    expect(html).toContain("BMH Jawa Timur");
    expect(html).toContain("Rakerwil Khusus BMH Jawa Timur");
    expect(html).toContain("Rapat Kerja Wilayah Jawa Timur");
    expect(html).not.toContain("Pembukaan Rakernas Nasional Pusat");
  });

  it("tidak fallback ke rundown pusat statis jika user daerah belum memiliki rundown", async () => {
    mocks.checkMemberAccess.mockResolvedValue({
      user: { id: "user-jatim" } as MemberAccess["user"],
      isAdmin: false,
      isSuperAdmin: false,
      status: "ok",
      profile: null,
      tenantId: JATIM_TENANT.id,
      tenant: JATIM_TENANT,
      memberships: [{ tenant: JATIM_TENANT, role: "peserta", isPrimary: true }],
      primaryTenantId: JATIM_TENANT.id,
      hasPusatMembership: false,
    });
    mocks.getRundownDays.mockResolvedValue([]);

    const element = await RundownSlot(BASE_SETTINGS);
    const html = renderToStaticMarkup(element);

    expect(html).toContain("BMH Jawa Timur");
    expect(html).toContain("belum tersedia");
    expect(html).not.toContain("Kedatangan peserta di lobi utama hotel");
  });

  it("menolak akses rundown jika daerah user sedang nonaktif", async () => {
    mocks.checkMemberAccess.mockResolvedValue({
      user: { id: "user-jatim" } as MemberAccess["user"],
      isAdmin: false,
      isSuperAdmin: false,
      status: "not_participant",
      profile: null,
      tenantId: JATIM_TENANT.id,
      tenant: { ...JATIM_TENANT, isActive: false },
      memberships: [],
      primaryTenantId: JATIM_TENANT.id,
      hasPusatMembership: false,
    });

    const element = await RundownSlot(BASE_SETTINGS);
    const html = renderToStaticMarkup(element);

    expect(mocks.getRundownDays).not.toHaveBeenCalled();
    expect(html).toContain("sedang tidak aktif");
  });
});

describe("Guardrail source code rundown auth gate & design system", () => {
  const root = process.cwd();

  it("app/(site)/page.tsx membungkus RundownSlot dalam <Suspense> dan tidak fetch rundown di level atas", () => {
    const homePage = fs.readFileSync(path.join(root, "app", "(site)", "page.tsx"), "utf-8");
    expect(homePage).toMatch(/<Suspense\b[\s\S]*?<RundownSlot[\s\S]*?<\/Suspense>/);
    expect(homePage).not.toContain("getRundownDays");
  });

  it("app/(site)/[daerah]/page.tsx memeriksa checkMemberAccess dan memakai RundownLockedCard", () => {
    const daerahPage = fs.readFileSync(path.join(root, "app", "(site)", "[daerah]", "page.tsx"), "utf-8");
    expect(daerahPage).toContain("checkMemberAccess");
    expect(daerahPage).toContain("RundownLockedCard");
  });

  it("components/rakernas/rundown-slot.tsx mematuhi aturan token warna (tanpa raw hex & kelas terlarang)", () => {
    const slotSrc = fs.readFileSync(path.join(root, "components", "rakernas", "rundown-slot.tsx"), "utf-8");
    expect(slotSrc.match(/#[0-9a-fA-F]{3,8}\b/)).toBeNull();
    expect(
      slotSrc.match(/\b(?:green-(?:200|300|400|500|600|700|800|900|950)|emerald-[0-9]{2,3}|yellow-[0-9]{2,3})\b/)
    ).toBeNull();
  });
});
