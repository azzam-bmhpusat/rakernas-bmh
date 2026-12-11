import fs from "node:fs";
import path from "node:path";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  cookieValues: new Map<string, string>(),
  authUser: { id: "00000000-0000-4000-8000-000000000001", email: "admin@bmh.or.id" } as {
    id: string;
    email: string;
  } | null,
  profileRow: null as unknown,
  allTenants: [] as Array<{
    id: string;
    slug: string;
    nama: string;
    kota: string | null;
    isPusat: boolean;
    isActive: boolean;
  }>,
  targetUserProfile: null as { role: string; tenant_id: string } | null,
  targetAuthUser: { id: "00000000-0000-4000-8000-000000000099", email: "user@daerah.bmh.or.id" },
  scanProfile: null as unknown,
  scanSession: null as unknown,
  deleteAttendancesEq: vi.fn(),
  broadcastSend: vi.fn().mockResolvedValue("ok"),
  revalidatePath: vi.fn(),
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      mocks.cookieValues.has(name) ? { name, value: mocks.cookieValues.get(name)! } : undefined,
  }),
}));

vi.mock("next/cache", () => ({
  revalidatePath: mocks.revalidatePath,
}));

vi.mock("next/server", () => ({
  after: (fn: () => unknown) => {
    void fn();
  },
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => ({ data: { user: mocks.authUser }, error: null }),
    },
  }),
}));

vi.mock("@/lib/tenant-server", () => ({
  toTenantInfo: (row: {
    id: string;
    slug: string;
    nama: string;
    kota: string | null;
    is_pusat: boolean;
    is_active: boolean;
  }) => ({
    id: row.id,
    slug: row.slug,
    nama: row.nama,
    kota: row.kota,
    isPusat: row.is_pusat,
    isActive: row.is_active,
  }),
  listTenants: async () => mocks.allTenants,
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    auth: {
      admin: {
        getUserById: async (id: string) =>
          id === mocks.targetAuthUser.id
            ? { data: { user: mocks.targetAuthUser }, error: null }
            : { data: { user: null }, error: null },
        deleteUser: vi.fn().mockResolvedValue({ error: null }),
      },
    },
    channel: () => ({
      send: mocks.broadcastSend,
      httpSend: mocks.broadcastSend,
      unsubscribe: vi.fn().mockResolvedValue("ok"),
    }),
    from: (table: string) => {
      if (table === "profiles") {
        return {
          select: (cols: string) => ({
            eq: (_col: string, val: string) => ({
              maybeSingle: async () => {
                // getAdminContext selects role, tenant_id, tenants(...)
                if (cols.includes("tenants(") && !cols.includes("avatar_url")) {
                  return { data: mocks.profileRow, error: null };
                }
                // scan() in scan-absen/actions.ts selects avatar_url + tenants(nama)
                if (cols.includes("avatar_url")) {
                  return { data: mocks.scanProfile, error: null };
                }
                // getProfileRoleAndTenant in manajemen-user/actions.ts
                if (val === mocks.targetAuthUser.id) {
                  return { data: mocks.targetUserProfile, error: null };
                }
                return { data: mocks.targetUserProfile, error: null };
              },
            }),
          }),
        };
      }
      if (table === "sessions") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: mocks.scanSession, error: null }),
            }),
          }),
        };
      }
      if (table === "attendances") {
        return {
          delete: () => ({
            eq: (...args: unknown[]) => {
              mocks.deleteAttendancesEq(...args);
              return Promise.resolve({ count: 0, error: null });
            },
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    },
  }),
}));

import {
  ADMIN_TENANT_COOKIE,
  ALL_TENANTS_SCOPE,
  RESERVED_TENANT_SLUGS,
  createTenantSchema,
  isReservedTenantSlug,
  tenantDisplayPath,
  tenantFormPath,
  tenantHomePath,
} from "@/lib/tenant";
import { allowedRolesForTenant, isRoleAllowedForTenant } from "@/lib/user-schema";
import { rundownDaySchema, rundownItemSchema } from "@/lib/content/schema";
import {
  createQrToken,
  createTicket,
  createUserQrToken,
  verifyQrTokenTenant,
  verifyTicket,
} from "@/lib/absen-token";
import { assertTenantAccess, getAdminContext } from "@/lib/auth/admin-context";
import { deleteUserAction, updateUserAction } from "@/app/(admin)/manajemen-user/actions";
import { deleteAllAttendancesAction } from "@/app/admin/actions";
import { DELETE_ALL_CONFIRM_PHRASE } from "@/lib/attendance-export";
import { recordScan } from "@/app/(admin)/scan-absen/actions";

const PUSAT_TENANT = {
  id: "11111111-1111-4111-8111-111111111111",
  slug: "pusat",
  nama: "BMH Pusat (Nasional)",
  kota: "Jakarta",
  isPusat: true,
  isActive: true,
};

const SURABAYA_TENANT = {
  id: "22222222-2222-4222-8222-222222222222",
  slug: "surabaya",
  nama: "BMH Jawa Timur",
  kota: "Surabaya",
  isPusat: false,
  isActive: true,
};

const BANDUNG_TENANT = {
  id: "33333333-3333-4333-8333-333333333333",
  slug: "jawa-barat",
  nama: "BMH Jawa Barat",
  kota: "Bandung",
  isPusat: false,
  isActive: true,
};

beforeAll(() => {
  process.env.ABSEN_TOKEN_SECRET = "test-absen-secret-1234567890";
});

beforeEach(() => {
  mocks.cookieValues.clear();
  mocks.authUser = { id: "00000000-0000-4000-8000-000000000001", email: "admin@bmh.or.id" };
  mocks.allTenants = [PUSAT_TENANT, SURABAYA_TENANT, BANDUNG_TENANT];
  mocks.profileRow = null;
  mocks.targetUserProfile = null;
  mocks.scanProfile = null;
  mocks.scanSession = null;
  mocks.deleteAttendancesEq.mockClear();
  mocks.broadcastSend.mockClear();
  mocks.revalidatePath.mockClear();
});

describe("lib/tenant helpers & schema", () => {
  it("mengenali slug reserved dengan benar", () => {
    expect(RESERVED_TENANT_SLUGS.has("dashboard")).toBe(true);
    expect(isReservedTenantSlug("Dashboard")).toBe(true);
    expect(isReservedTenantSlug("kelola-daerah")).toBe(true);
    expect(isReservedTenantSlug("surabaya")).toBe(false);
  });

  it("menolak reserved slug & format tidak valid di createTenantSchema", () => {
    expect(createTenantSchema.safeParse({ nama: "BMH Surabaya", slug: "dashboard" }).success).toBe(false);
    expect(createTenantSchema.safeParse({ nama: "BMH Surabaya", slug: "Bad Slug!" }).success).toBe(false);
    const ok = createTenantSchema.safeParse({ nama: "BMH Jawa Timur", slug: "surabaya", kota: "Surabaya" });
    expect(ok.success).toBe(true);
  });

  it("membangun path home, display, dan form per tenant", () => {
    expect(tenantHomePath("pusat")).toBe("/");
    expect(tenantHomePath(null)).toBe("/");
    expect(tenantHomePath("surabaya")).toBe("/surabaya");

    expect(tenantDisplayPath("pusat", "display")).toBe("/display");
    expect(tenantDisplayPath("pusat", "display-absen", 4)).toBe("/display-absen?sesi=4");
    expect(tenantDisplayPath("surabaya", "display")).toBe("/surabaya/display");
    expect(tenantDisplayPath("surabaya", "display-absen", 9)).toBe("/surabaya/display-absen?sesi=9");

    expect(tenantFormPath("pusat")).toBe("/form");
    expect(tenantFormPath("surabaya")).toBe("/surabaya/form");
  });
});

describe("lib/user-schema regional role restriction", () => {
  it("pusat mengizinkan 7 peran, sedangkan daerah hanya admin dan peserta", () => {
    expect(allowedRolesForTenant(true)).toHaveLength(7);
    expect(allowedRolesForTenant(false)).toEqual(["admin", "peserta"]);

    expect(isRoleAllowedForTenant("admin", false)).toBe(true);
    expect(isRoleAllowedForTenant("peserta", false)).toBe(true);
    expect(isRoleAllowedForTenant("user", false)).toBe(false);
    expect(isRoleAllowedForTenant("direksi_pengurus", false)).toBe(false);
    expect(isRoleAllowedForTenant("direksi_pengurus", true)).toBe(true);
  });
});

describe("lib/absen-token tenant isolation & legacy fallback", () => {
  it("token QR & tiket mengikat slug tenant dan mendukung fallback pusat", () => {
    const now = 1_700_000_000_000;
    const sbyToken = createQrToken("surabaya", now);
    expect(verifyQrTokenTenant(sbyToken.token, now)).toBe("surabaya");

    const pusatLegacyToken = createQrToken(now);
    expect(verifyQrTokenTenant(pusatLegacyToken.token, now)).toBe("pusat");

    const { value } = createTicket("surabaya", now);
    const verified = verifyTicket(value, now + 1000);
    expect(verified?.tenantSlug).toBe("surabaya");

    const legacyTicket = createTicket(now);
    expect(verifyTicket(legacyTicket.value, now + 1000)?.tenantSlug).toBe("pusat");
  });
});

describe("getAdminContext & cross-tenant access guards", () => {
  it("mengunci Admin Daerah ke ownTenant dan mengabaikan cookie switcher", async () => {
    mocks.cookieValues.set(ADMIN_TENANT_COOKIE, ALL_TENANTS_SCOPE);
    mocks.profileRow = {
      role: "admin",
      tenant_id: SURABAYA_TENANT.id,
      tenants: {
        id: SURABAYA_TENANT.id,
        slug: SURABAYA_TENANT.slug,
        nama: SURABAYA_TENANT.nama,
        kota: SURABAYA_TENANT.kota,
        is_pusat: false,
        is_active: true,
      },
    };

    const ctx = await getAdminContext({ allowAllScope: true });
    expect(ctx).not.toBeNull();
    expect(ctx?.isSuperAdmin).toBe(false);
    expect(ctx?.isAllScope).toBe(false);
    expect(ctx?.activeTenant?.slug).toBe("surabaya");
    expect(ctx?.activeTenantId).toBe(SURABAYA_TENANT.id);
    expect(assertTenantAccess(ctx!, SURABAYA_TENANT.id)).toBe(true);
    expect(assertTenantAccess(ctx!, PUSAT_TENANT.id)).toBe(false);
    expect(assertTenantAccess(ctx!, BANDUNG_TENANT.id)).toBe(false);
  });

  it("Super Admin Pusat mendukung mode Semua Daerah saat allowAllScope=true", async () => {
    mocks.cookieValues.set(ADMIN_TENANT_COOKIE, ALL_TENANTS_SCOPE);
    mocks.profileRow = {
      role: "admin",
      tenant_id: PUSAT_TENANT.id,
      tenants: {
        id: PUSAT_TENANT.id,
        slug: PUSAT_TENANT.slug,
        nama: PUSAT_TENANT.nama,
        kota: PUSAT_TENANT.kota,
        is_pusat: true,
        is_active: true,
      },
    };

    const allCtx = await getAdminContext({ allowAllScope: true });
    expect(allCtx?.isSuperAdmin).toBe(true);
    expect(allCtx?.isAllScope).toBe(true);
    expect(allCtx?.activeTenant).toBeNull();

    const scopedCtx = await getAdminContext();
    expect(scopedCtx?.isAllScope).toBe(false);
    expect(scopedCtx?.activeTenant?.slug).toBe("pusat");
  });

  it("menolak updateUserAction & deleteUserAction lintas wilayah", async () => {
    mocks.profileRow = {
      role: "admin",
      tenant_id: SURABAYA_TENANT.id,
      tenants: {
        id: SURABAYA_TENANT.id,
        slug: SURABAYA_TENANT.slug,
        nama: SURABAYA_TENANT.nama,
        kota: SURABAYA_TENANT.kota,
        is_pusat: false,
        is_active: true,
      },
    };
    mocks.targetUserProfile = { role: "peserta", tenant_id: BANDUNG_TENANT.id };

    const updateRes = await updateUserAction(mocks.targetAuthUser.id, { role: "admin" });
    expect(updateRes.success).toBe(false);
    expect(updateRes.error).toContain("wilayah Anda sendiri");

    const deleteRes = await deleteUserAction(mocks.targetAuthUser.id);
    expect(deleteRes.success).toBe(false);
    expect(deleteRes.error).toContain("wilayah Anda sendiri");
  });

  it("menolak deleteAllAttendancesAction saat mode Semua Daerah & mengisolasi tenant saat spesifik", async () => {
    mocks.cookieValues.set(ADMIN_TENANT_COOKIE, ALL_TENANTS_SCOPE);
    mocks.profileRow = {
      role: "admin",
      tenant_id: PUSAT_TENANT.id,
      tenants: {
        id: PUSAT_TENANT.id,
        slug: PUSAT_TENANT.slug,
        nama: PUSAT_TENANT.nama,
        kota: PUSAT_TENANT.kota,
        is_pusat: true,
        is_active: true,
      },
    };

    const blocked = await deleteAllAttendancesAction(DELETE_ALL_CONFIRM_PHRASE);
    expect(blocked.success).toBe(false);
    expect(mocks.deleteAttendancesEq).not.toHaveBeenCalled();

    mocks.cookieValues.set(ADMIN_TENANT_COOKIE, "surabaya");
    const allowed = await deleteAllAttendancesAction(DELETE_ALL_CONFIRM_PHRASE);
    expect(allowed.success).toBe(true);
    expect(mocks.deleteAttendancesEq).toHaveBeenCalledWith("tenant_id", SURABAYA_TENANT.id);
  });

  it("menolak recordScan lintas wilayah pada scan-absen", async () => {
    mocks.profileRow = {
      role: "admin",
      tenant_id: SURABAYA_TENANT.id,
      tenants: {
        id: SURABAYA_TENANT.id,
        slug: SURABAYA_TENANT.slug,
        nama: SURABAYA_TENANT.nama,
        kota: SURABAYA_TENANT.kota,
        is_pusat: false,
        is_active: true,
      },
    };
    const userId = "00000000-0000-4000-8000-000000000055";
    mocks.scanProfile = {
      id: userId,
      tenant_id: BANDUNG_TENANT.id,
      nama: "Peserta Bandung",
      nama_google: null,
      email: "peserta@jabar.bmh.or.id",
      perwakilan_daerah: "Jawa Barat",
      jabatan: null,
      kategori: null,
      avatar_url: null,
      tenants: { nama: BANDUNG_TENANT.nama },
    };
    mocks.scanSession = {
      id: 20,
      tenant_id: SURABAYA_TENANT.id,
      nama: "Sesi Rapat",
      hari: 1,
      is_active: true,
    };

    const qr = createUserQrToken(userId);
    const result = await recordScan(qr, 20);
    expect(result.status).toBe("error");
    if (result.status === "error") {
      expect(result.message).toContain("BMH Jawa Barat");
    }
  });
});

describe("Cache Components SSR guardrails", () => {
  it("SiteHeader di app/(site)/layout.tsx dibungkus <Suspense> agar usePathname aman di rute dinamis", () => {
    const layoutSrc = fs.readFileSync(path.join(process.cwd(), "app", "(site)", "layout.tsx"), "utf-8");
    expect(layoutSrc).toMatch(/<Suspense[^>]*>\s*<SiteHeader/);
  });

  it("getPusatTenant memakai 'use cache' dan PublicFooter dibungkus <Suspense>", () => {
    const tenantServerSrc = fs.readFileSync(path.join(process.cwd(), "lib", "tenant-server.ts"), "utf-8");
    expect(tenantServerSrc).toMatch(/export async function getPusatTenant\([^)]*\)[^{]*\{\s*"use cache";/);

    const publicPageSrc = fs.readFileSync(
      path.join(process.cwd(), "components", "rakernas", "public-page.tsx"),
      "utf-8"
    );
    expect(publicPageSrc).toMatch(/<Suspense[^>]*>\s*<PublicFooter/);
  });

  it("halaman edit notula membungkus akses params dinamis di dalam <Suspense>", () => {
    const editNotulaSrc = fs.readFileSync(
      path.join(process.cwd(), "app", "(admin)", "kelola-konten", "notula-rapat", "[id]", "edit", "page.tsx"),
      "utf-8"
    );
    expect(editNotulaSrc).toContain("<Suspense");
    expect(editNotulaSrc).toContain("<EditNotulaContent");
  });
});

describe("Rundown dinamis, halaman notula baru, dan pembatasan dashboard/QR", () => {
  it("rundownDaySchema & rundownItemSchema mendukung hari fleksibel (1..30) dan validasi PIC/detail", () => {
    expect(rundownDaySchema.safeParse({ dayNumber: 5, label: "Hari 5", tanggal: null, urutan: 5 }).success).toBe(true);
    expect(rundownDaySchema.safeParse({ dayNumber: 0, label: "Hari 0" }).success).toBe(false);
    expect(
      rundownItemSchema.safeParse({
        dayId: 1,
        waktu: "08.00 - 09.30",
        judul: "Rapat Pleno",
        section: "Pembukaan",
        details: ["Poin 1"],
        pic: [{ role: "Narasumber", name: "Ustadz Ahmad" }],
        isCore: true,
        urutan: 1,
      }).success
    ).toBe(true);
  });

  it("halaman notula mengarahkan tombol tambah & edit ke rute terpisah tanpa function prop RSC", () => {
    const notulaPage = fs.readFileSync(
      path.join(process.cwd(), "app", "(admin)", "kelola-konten", "notula-rapat", "page.tsx"),
      "utf-8"
    );
    expect(notulaPage).toContain('createHref="/kelola-konten/notula-rapat/baru"');
    expect(notulaPage).toContain('editHrefTemplate="/kelola-konten/notula-rapat/[id]/edit"');
    expect(notulaPage).not.toContain("editHref={");
  });

  it("dashboard menghapus tombol Cetak QR Absen & Videotron Aula dan middleware memblokir /admin/qr untuk Admin Daerah", () => {
    const dashSrc = fs.readFileSync(
      path.join(process.cwd(), "app", "(admin)", "dashboard", "page.tsx"),
      "utf-8"
    );
    expect(dashSrc).not.toContain("Cetak QR Absen");
    expect(dashSrc).not.toContain("Videotron Aula");

    const mwSrc = fs.readFileSync(
      path.join(process.cwd(), "lib", "supabase", "middleware.ts"),
      "utf-8"
    );
    expect(mwSrc).toContain('pathname.startsWith("/admin/qr/")');
    expect(mwSrc).toContain("!isSuperAdmin");
  });
});
