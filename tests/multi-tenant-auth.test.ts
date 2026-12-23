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
  targetUserProfile: null as { role: string; tenant_id: string; email?: string; tenants?: { nama: string } } | null,
  targetAuthUser: { id: "00000000-0000-4000-8000-000000000099", email: "user@daerah.bmh.or.id" },
  memberships: [] as Array<{ user_id: string; tenant_id: string; role: string; tenants?: Record<string, unknown> }>,
  insertedMemberships: [] as Array<{ user_id: string; tenant_id: string; role: string }>,
  updatedMemberships: [] as Array<{ user_id: string; tenant_id: string; values: Record<string, unknown> }>,
  deletedMemberships: [] as Array<{ user_id: string; tenant_id: string }>,
  deletedRoomOccupants: [] as Array<{ profile_id: string; tenant_id: string }>,
  existingEmailProfile: null as { id: string; email: string; tenant_id: string; tenants: { nama: string } } | null,
  existingAuthLookup: null as { id: string; email: string; last_sign_in_at: string | null; raw_app_meta_data: Record<string, unknown> | null } | null,
  insertedProfiles: [] as Array<Record<string, unknown>>,
  insertProfileError: null as { code: string; message: string } | null,
  scanProfile: null as unknown,
  scanSession: null as unknown,
  createUser: vi.fn().mockResolvedValue({ data: { user: { id: "00000000-0000-4000-8000-000000000088" } }, error: null }),
  deleteUser: vi.fn().mockResolvedValue({ error: null }),
  updateUserById: vi.fn().mockResolvedValue({ error: null }),
  deleteAttendancesEq: vi.fn(),
  broadcastSend: vi.fn().mockResolvedValue("ok"),
  revalidatePath: vi.fn(),
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      mocks.cookieValues.has(name) ? { name, value: mocks.cookieValues.get(name)! } : undefined,
    set: (name: string, value: string) => {
      mocks.cookieValues.set(name, value);
    },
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
            : id === mocks.authUser?.id
              ? { data: { user: mocks.authUser }, error: null }
              : { data: { user: null }, error: null },
        createUser: mocks.createUser,
        updateUserById: mocks.updateUserById,
        deleteUser: mocks.deleteUser,
      },
    },
    channel: () => ({
      send: mocks.broadcastSend,
      httpSend: mocks.broadcastSend,
      unsubscribe: vi.fn().mockResolvedValue("ok"),
    }),
    rpc: async (fn: string) => {
      if (fn === "find_auth_user_by_email") {
        return {
          data: mocks.existingAuthLookup ? [mocks.existingAuthLookup] : [],
          error: null,
        };
      }
      return { data: null, error: null };
    },
    from: (table: string) => {
      if (table === "profiles") {
        let mode: "select" | "insert" | "update" = "select";
        let insertRow: Record<string, unknown> = {};
        const filters: Record<string, unknown> = {};
        let ilikeEmail: string | null = null;
        const builder: Record<string, unknown> = {
          select: (cols: string) => {
            filters.__cols = cols;
            return builder;
          },
          insert: (row: Record<string, unknown>) => {
            mode = "insert";
            insertRow = row;
            return builder;
          },
          update: () => {
            mode = "update";
            return builder;
          },
          eq: (col: string, val: unknown) => {
            filters[col] = val;
            return builder;
          },
          ilike: (col: string, val: unknown) => {
            if (col === "email") ilikeEmail = String(val).toLowerCase();
            return builder;
          },
          maybeSingle: async () => {
            if (ilikeEmail) {
              if (
                mocks.existingEmailProfile &&
                mocks.existingEmailProfile.email.toLowerCase() === ilikeEmail
              ) {
                return { data: mocks.existingEmailProfile, error: null };
              }
              return { data: null, error: null };
            }
            const cols = String(filters.__cols ?? "");
            const val = String(filters.id ?? "");
            if (cols.includes("avatar_url")) {
              return { data: mocks.scanProfile, error: null };
            }
            if (cols.includes("is_pusat") || (val === mocks.authUser?.id && cols.includes("tenants"))) {
              return { data: mocks.profileRow, error: null };
            }
            if (val === mocks.targetAuthUser.id) {
              return { data: mocks.targetUserProfile, error: null };
            }
            return { data: mocks.targetUserProfile, error: null };
          },
          then: (resolve: (v: unknown) => unknown) => {
            if (mode === "insert") {
              if (mocks.insertProfileError) {
                return resolve({ error: mocks.insertProfileError });
              }
              mocks.insertedProfiles.push(insertRow);
              return resolve({ data: insertRow, error: null });
            }
            return resolve({ data: null, error: null });
          },
        };
        return builder;
      }
      if (table === "user_tenant_memberships") {
        let mode: "select" | "insert" | "update" | "delete" = "select";
        let payload: Record<string, unknown> = {};
        const filters: Array<{ op: "eq" | "neq"; col: string; val: unknown }> = [];
        const match = () =>
          mocks.memberships.filter((m) =>
            filters.every((f) => {
              const v = (m as Record<string, unknown>)[f.col];
              return f.op === "eq" ? v === f.val : v !== f.val;
            })
          );
        const builder: Record<string, unknown> = {
          select: () => builder,
          insert: (row: Record<string, unknown>) => {
            mode = "insert";
            payload = row;
            return builder;
          },
          update: (vals: Record<string, unknown>) => {
            mode = "update";
            payload = vals;
            return builder;
          },
          delete: () => {
            mode = "delete";
            return builder;
          },
          eq: (col: string, val: unknown) => {
            filters.push({ op: "eq", col, val });
            return builder;
          },
          neq: (col: string, val: unknown) => {
            filters.push({ op: "neq", col, val });
            return builder;
          },
          maybeSingle: async () => ({ data: match()[0] ?? null, error: null }),
          then: (resolve: (v: unknown) => unknown) => {
            if (mode === "insert") {
              mocks.insertedMemberships.push(payload as { user_id: string; tenant_id: string; role: string });
              mocks.memberships.push(payload as { user_id: string; tenant_id: string; role: string });
              return resolve({ data: payload, error: null });
            }
            if (mode === "update") {
              const uid = String(filters.find((f) => f.col === "user_id")?.val ?? "");
              const tid = String(filters.find((f) => f.col === "tenant_id")?.val ?? "");
              mocks.updatedMemberships.push({ user_id: uid, tenant_id: tid, values: payload });
              for (const m of match()) {
                if (typeof payload.role === "string") m.role = payload.role;
              }
              return resolve({ data: null, error: null });
            }
            if (mode === "delete") {
              const uid = String(filters.find((f) => f.col === "user_id")?.val ?? "");
              const tid = String(filters.find((f) => f.col === "tenant_id")?.val ?? "");
              mocks.deletedMemberships.push({ user_id: uid, tenant_id: tid });
              mocks.memberships = mocks.memberships.filter((m) => !(m.user_id === uid && m.tenant_id === tid));
              return resolve({ data: null, error: null });
            }
            return resolve({ data: match(), error: null });
          },
        };
        return builder;
      }
      if (table === "hotel_room_occupants") {
        const filters: Record<string, unknown> = {};
        const builder: Record<string, unknown> = {
          delete: () => builder,
          eq: (col: string, val: unknown) => {
            filters[col] = val;
            return builder;
          },
          then: (resolve: (v: unknown) => unknown) => {
            mocks.deletedRoomOccupants.push({
              profile_id: String(filters.profile_id ?? ""),
              tenant_id: String(filters.tenant_id ?? ""),
            });
            return resolve({ data: null, error: null });
          },
        };
        return builder;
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
          insert: () => Promise.resolve({ error: null }),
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
import {
  createUserAction,
  deleteUserAction,
  setUserActiveAction,
  updateUserAction,
} from "@/app/(admin)/manajemen-user/actions";
import { deleteAllAttendancesAction } from "@/app/admin/actions";
import { switchAdminTenantAction } from "@/app/(admin)/kelola-daerah/actions";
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
  mocks.memberships = [];
  mocks.insertedMemberships = [];
  mocks.updatedMemberships = [];
  mocks.deletedMemberships = [];
  mocks.deletedRoomOccupants = [];
  mocks.existingEmailProfile = null;
  mocks.existingAuthLookup = null;
  mocks.insertedProfiles = [];
  mocks.insertProfileError = null;
  mocks.scanProfile = null;
  mocks.scanSession = null;
  mocks.createUser.mockClear();
  mocks.deleteUser.mockClear();
  mocks.updateUserById.mockClear();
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

  it("mengizinkan recordScan untuk peserta asal Pusat yang sudah tertaut ke wilayah sesi", async () => {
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
      tenant_id: PUSAT_TENANT.id,
      nama: "Pimpinan Pusat",
      nama_google: null,
      email: "pimpinan@bmh.or.id",
      perwakilan_daerah: "BMH Pusat",
      jabatan: "Direktur",
      kategori: "pusat",
      avatar_url: null,
      tenants: { nama: PUSAT_TENANT.nama },
    };
    mocks.scanSession = {
      id: 21,
      tenant_id: SURABAYA_TENANT.id,
      nama: "Sesi Pembukaan Jatim",
      hari: 1,
      is_active: true,
    };
    mocks.memberships = [
      { user_id: userId, tenant_id: PUSAT_TENANT.id, role: "direksi_pengurus" },
      { user_id: userId, tenant_id: SURABAYA_TENANT.id, role: "peserta" },
    ];

    const qr = createUserQrToken(userId);
    const result = await recordScan(qr, 21);
    expect(result.status).toBe("ok");
  });

  it("auto-link akun asal Pusat ke BMH Jawa Timur tanpa memanggil createUser & menolak duplikat link", async () => {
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
    mocks.existingEmailProfile = {
      id: mocks.targetAuthUser.id,
      email: "pimpinan@bmh.or.id",
      tenant_id: PUSAT_TENANT.id,
      tenants: { nama: PUSAT_TENANT.nama },
    };

    const linked = await createUserAction({
      email: "pimpinan@bmh.or.id",
      password: "",
      role: "peserta",
    });
    expect(linked.success).toBe(true);
    expect(linked.linked).toBe(true);
    expect(mocks.createUser).not.toHaveBeenCalled();
    expect(mocks.insertedMemberships).toEqual([
      { user_id: mocks.targetAuthUser.id, tenant_id: SURABAYA_TENANT.id, role: "peserta" },
    ]);

    const dup = await createUserAction({
      email: "pimpinan@bmh.or.id",
      password: "",
      role: "peserta",
    });
    expect(dup.success).toBe(false);
    expect(dup.error).toContain("sudah terdaftar");
  });

  it("membatasi wewenang Admin Daerah pada akun tautan asal Pusat (hanya ubah peran & lepas keanggotaan)", async () => {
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
    mocks.targetUserProfile = {
      role: "direksi_pengurus",
      tenant_id: PUSAT_TENANT.id,
      tenants: { nama: PUSAT_TENANT.nama },
    };
    mocks.memberships = [
      { user_id: mocks.authUser!.id, tenant_id: SURABAYA_TENANT.id, role: "admin" },
      { user_id: mocks.targetAuthUser.id, tenant_id: PUSAT_TENANT.id, role: "direksi_pengurus" },
      { user_id: mocks.targetAuthUser.id, tenant_id: SURABAYA_TENANT.id, role: "peserta" },
    ];

    const blockedPassword = await updateUserAction(mocks.targetAuthUser.id, { password: "PasswordBaru123" });
    expect(blockedPassword.success).toBe(false);
    expect(mocks.updateUserById).not.toHaveBeenCalled();

    const blockedProfile = await updateUserAction(mocks.targetAuthUser.id, {}, { nama: "Diubah" });
    expect(blockedProfile.success).toBe(false);

    const blockedBan = await setUserActiveAction(mocks.targetAuthUser.id, false);
    expect(blockedBan.success).toBe(false);
    expect(blockedBan.error).toContain("Lepas dari BMH Jawa Timur");

    const allowedRole = await updateUserAction(mocks.targetAuthUser.id, { role: "admin" });
    expect(allowedRole.success).toBe(true);
    expect(mocks.updatedMemberships).toEqual([
      { user_id: mocks.targetAuthUser.id, tenant_id: SURABAYA_TENANT.id, values: { role: "admin" } },
    ]);

    const unlinked = await deleteUserAction(mocks.targetAuthUser.id, SURABAYA_TENANT.id);
    expect(unlinked.success).toBe(true);
    expect(unlinked.message).toContain("dicabut");
    expect(mocks.deleteUser).not.toHaveBeenCalled();
    expect(mocks.deletedMemberships).toEqual([
      { user_id: mocks.targetAuthUser.id, tenant_id: SURABAYA_TENANT.id },
    ]);
    expect(mocks.deletedRoomOccupants).toEqual([
      { profile_id: mocks.targetAuthUser.id, tenant_id: SURABAYA_TENANT.id },
    ]);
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
    expect(mwSrc).toContain('"/admin/qr"');
    expect(mwSrc).toContain("!isSuperAdmin");
  });

  it("semua embed tenants pada query profiles memakai FK eksplisit profiles_tenant_id_fkey", () => {
    const roots = ["app", "lib", "components"];
    const offenders: string[] = [];
    const ambiguousProfilesEmbed = /\.from\("profiles"\)\s*\.select\((?:(?!\.from\()[\s\S]){0,300}?\btenants(?:!inner)?\(/;
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.(ts|tsx)$/.test(entry.name)) {
          const src = fs.readFileSync(full, "utf-8");
          if (ambiguousProfilesEmbed.test(src)) {
            offenders.push(path.relative(process.cwd(), full));
          }
        }
      }
    };
    for (const r of roots) walk(path.join(process.cwd(), r));
    expect(offenders).toEqual([]);
  });

  it("memulihkan akun yatim auth.users tanpa menghapusnya saat insert profiles gagal", async () => {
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
    mocks.existingAuthLookup = {
      id: "00000000-0000-4000-8000-000000000077",
      email: "yatim@bmh.or.id",
      last_sign_in_at: null,
      raw_app_meta_data: { provider: "email" },
    };
    mocks.targetUserProfile = null;

    const ok = await createUserAction(
      { email: "yatim@bmh.or.id", password: "", role: "peserta" },
      { nama: "Peserta Yatim", perwakilan_daerah: "BMH Jawa Timur" }
    );
    expect(ok.success).toBe(true);
    expect(ok.message).toContain("dipulihkan");
    expect(mocks.createUser).not.toHaveBeenCalled();
    expect(mocks.updateUserById).toHaveBeenCalledWith(
      "00000000-0000-4000-8000-000000000077",
      expect.objectContaining({
        email_confirm: true,
        password: expect.any(String),
        app_metadata: expect.objectContaining({ tenant_id: SURABAYA_TENANT.id }),
      })
    );
    expect(mocks.insertedProfiles).toEqual([
      expect.objectContaining({
        id: "00000000-0000-4000-8000-000000000077",
        email: "yatim@bmh.or.id",
        role: "peserta",
        tenant_id: SURABAYA_TENANT.id,
      }),
    ]);

    mocks.insertProfileError = { code: "23505", message: "duplicate participant" };
    const dup = await createUserAction(
      { email: "yatim@bmh.or.id", password: "", role: "peserta" },
      { nama: "Peserta Yatim", perwakilan_daerah: "BMH Jawa Timur" }
    );
    expect(dup.success).toBe(false);
    expect(dup.error).toContain("tidak dihapus");
    expect(mocks.deleteUser).not.toHaveBeenCalled();
  });

  it("member-tenant-switcher membungkus setiap DropdownMenuLabel di dalam DropdownMenuGroup (anti Base UI error #31)", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "components", "rakernas", "member-tenant-switcher.tsx"),
      "utf-8"
    );
    const labelCount = (src.match(/<DropdownMenuLabel\b/g) ?? []).length;
    const groupWrappedCount = (
      src.match(/<DropdownMenuGroup>\s*<DropdownMenuLabel\b/g) ?? []
    ).length;
    expect(labelCount).toBeGreaterThan(0);
    expect(groupWrappedCount).toBe(labelCount);
  });

  it("switchAdminTenantAction mengizinkan admin multi-daerah beralih antar daerah kelolaannya, namun menolak 'all' dan daerah lain", async () => {
    const adminId = mocks.authUser!.id;
    mocks.memberships = [
      {
        user_id: adminId,
        tenant_id: SURABAYA_TENANT.id,
        role: "admin",
        tenants: {
          id: SURABAYA_TENANT.id,
          slug: SURABAYA_TENANT.slug,
          nama: SURABAYA_TENANT.nama,
          kota: SURABAYA_TENANT.kota,
          is_pusat: false,
          is_active: true,
        },
      },
      {
        user_id: adminId,
        tenant_id: BANDUNG_TENANT.id,
        role: "admin",
        tenants: {
          id: BANDUNG_TENANT.id,
          slug: BANDUNG_TENANT.slug,
          nama: BANDUNG_TENANT.nama,
          kota: BANDUNG_TENANT.kota,
          is_pusat: false,
          is_active: true,
        },
      },
    ];

    const toJabar = await switchAdminTenantAction("jawa-barat");
    expect(toJabar.success).toBe(true);
    expect(mocks.cookieValues.get(ADMIN_TENANT_COOKIE)).toBe("jawa-barat");

    const toSby = await switchAdminTenantAction("surabaya");
    expect(toSby.success).toBe(true);
    expect(mocks.cookieValues.get(ADMIN_TENANT_COOKIE)).toBe("surabaya");

    const toAll = await switchAdminTenantAction(ALL_TENANTS_SCOPE);
    expect(toAll.success).toBe(false);
    expect(mocks.cookieValues.get(ADMIN_TENANT_COOKIE)).toBe("surabaya");

    const toPusat = await switchAdminTenantAction("pusat");
    expect(toPusat.success).toBe(false);
    expect(mocks.cookieValues.get(ADMIN_TENANT_COOKIE)).toBe("surabaya");
  });

  it("switchAdminTenantAction menolak admin satu daerah berpindah ke daerah lain atau 'all'", async () => {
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

    expect((await switchAdminTenantAction("jawa-barat")).success).toBe(false);
    expect((await switchAdminTenantAction(ALL_TENANTS_SCOPE)).success).toBe(false);
    expect(mocks.cookieValues.has(ADMIN_TENANT_COOKIE)).toBe(false);
  });

  it("switchAdminTenantAction mengizinkan Super Admin Pusat memilih 'all', 'surabaya', dan 'pusat'", async () => {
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

    expect((await switchAdminTenantAction(ALL_TENANTS_SCOPE)).success).toBe(true);
    expect(mocks.cookieValues.get(ADMIN_TENANT_COOKIE)).toBe(ALL_TENANTS_SCOPE);

    expect((await switchAdminTenantAction("surabaya")).success).toBe(true);
    expect(mocks.cookieValues.get(ADMIN_TENANT_COOKIE)).toBe("surabaya");

    expect((await switchAdminTenantAction("pusat")).success).toBe(true);
    expect(mocks.cookieValues.get(ADMIN_TENANT_COOKIE)).toBe("pusat");
  });

  it("form-data-direksi memeriksa hasPusatMembership dan membaca user_tenant_memberships", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "app", "(site)", "form-data-direksi", "page.tsx"),
      "utf-8"
    );
    expect(src).toContain("!access.hasPusatMembership");
    expect(src).toContain('.from("user_tenant_memberships")');
    expect(src).toContain('.eq("role", "direksi_pengurus")');
  });

  it("kontribusi-section memeriksa role admin pada tenant aktif, bukan access.isAdmin global", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "components", "rakernas", "kontribusi-section.tsx"),
      "utf-8"
    );
    expect(src).not.toContain("access.isAdmin");
    expect(src).toContain("m.tenant.id === access.tenantId && m.role === \"admin\"");
  });
});
