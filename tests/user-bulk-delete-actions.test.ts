import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const ME = "11111111-1111-4111-8111-111111111111";
const ADMIN_A = "22222222-2222-4222-8222-222222222222";
const ADMIN_B = "22222222-2222-4222-8222-222222222223";
const ADMIN_C = "22222222-2222-4222-8222-222222222224";
const USER_1 = "33333333-3333-4333-8333-333333333331";
const USER_2 = "33333333-3333-4333-8333-333333333332";
const USER_3 = "33333333-3333-4333-8333-333333333333";
const USER_OTHER_TENANT = "33333333-3333-4333-8333-333333333339";

const TENANT_PUSAT = {
  id: "44444444-4444-4444-8444-444444444444",
  slug: "pusat",
  nama: "BMH Pusat (Nasional)",
  kota: "Jakarta",
  isPusat: true,
  isActive: true,
};
const TENANT_JATIM = {
  id: "55555555-5555-4555-8555-555555555555",
  slug: "jawa-timur",
  nama: "BMH Jawa Timur",
  kota: "Surabaya",
  isPusat: false,
  isActive: true,
};
const TENANT_JABAR = {
  id: "66666666-6666-4666-8666-666666666666",
  slug: "jawa-barat",
  nama: "BMH Jawa Barat",
  kota: "Bandung",
  isPusat: false,
  isActive: true,
};

interface ProfileRow {
  id: string;
  role: "admin" | "peserta" | "user";
  tenant_id: string;
}

interface MembershipRow {
  user_id: string;
  tenant_id: string;
  role: "admin" | "peserta" | "user";
}

interface RoomOccupantRow {
  profile_id: string;
  tenant_id: string;
}

const state = vi.hoisted(() => ({
  authenticated: true,
  isSuperAdmin: true,
  ownTenant: null as {
    id: string;
    slug: string;
    nama: string;
    kota: string;
    isPusat: boolean;
    isActive: boolean;
  } | null,
  activeTenant: null as {
    id: string;
    slug: string;
    nama: string;
    kota: string;
    isPusat: boolean;
    isActive: boolean;
  } | null,
  profiles: [] as ProfileRow[],
  memberships: [] as MembershipRow[],
  useMemberships: true,
  roomOccupants: [] as RoomOccupantRow[],
  banned: {} as Record<string, string | null>,
  deleteErrors: {} as Record<string, { code?: string; message: string }>,
  deletedRoomOccupants: [] as RoomOccupantRow[],
  deletedMemberships: [] as { user_id: string; tenant_id: string }[],
}));

const mocks = vi.hoisted(() => ({
  createAdminClient: vi.fn(),
  deleteUser: vi.fn(),
  getUserById: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock("@/lib/auth/admin-context", () => ({
  assertTenantAccess: (ctx: { isSuperAdmin: boolean; ownTenant: { id: string } }, id?: string | null) =>
    Boolean(id && (ctx.isSuperAdmin || ctx.ownTenant.id === id)),
  getAdminContext: async () => {
    if (!state.authenticated) return null;
    return {
      user: { id: ME },
      isSuperAdmin: state.isSuperAdmin,
      ownTenant: state.ownTenant,
      activeTenant: state.activeTenant,
      activeTenantId: state.activeTenant?.id ?? null,
      isAllScope: state.activeTenant === null,
      allTenants: [TENANT_PUSAT, TENANT_JATIM, TENANT_JABAR],
    };
  },
}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: mocks.createAdminClient }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));

import { bulkDeleteUsersAction } from "@/app/(admin)/manajemen-user/actions";

function makeTable<T extends Record<string, unknown>>(
  getRows: () => T[],
  onDelete?: (matched: T[]) => void
) {
  const filters: { op: "eq" | "neq" | "in"; col: string; val: unknown }[] = [];
  let deleting = false;

  const filterRows = () =>
    getRows().filter((row) =>
      filters.every((f) => {
        const v = row[f.col];
        if (f.op === "eq") return v === f.val;
        if (f.op === "neq") return v !== f.val;
        return Array.isArray(f.val) && f.val.includes(v);
      })
    );

  const builder: Record<string, unknown> = {
    select: () => builder,
    delete: () => {
      deleting = true;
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
    in: (col: string, val: unknown[]) => {
      filters.push({ op: "in", col, val });
      return builder;
    },
    maybeSingle: async () => ({ data: filterRows()[0] ?? null, error: null }),
    then: (resolve: (v: unknown) => unknown) => {
      const matched = filterRows();
      if (deleting) {
        onDelete?.(matched);
        return resolve({ error: null });
      }
      return resolve({ data: matched, error: null });
    },
  };
  return builder;
}

beforeEach(() => {
  vi.clearAllMocks();
  state.authenticated = true;
  state.isSuperAdmin = true;
  state.ownTenant = TENANT_PUSAT;
  state.activeTenant = TENANT_PUSAT;
  state.useMemberships = true;
  state.profiles = [
    { id: ME, role: "admin", tenant_id: TENANT_PUSAT.id },
    { id: USER_1, role: "peserta", tenant_id: TENANT_PUSAT.id },
    { id: USER_2, role: "peserta", tenant_id: TENANT_PUSAT.id },
    { id: USER_3, role: "peserta", tenant_id: TENANT_PUSAT.id },
  ];
  state.memberships = [];
  state.roomOccupants = [];
  state.banned = {};
  state.deleteErrors = {};
  state.deletedRoomOccupants = [];
  state.deletedMemberships = [];

  mocks.getUserById.mockImplementation(async (id: string) => ({
    data: { user: { id, banned_until: state.banned[id] ?? null } },
    error: null,
  }));
  mocks.deleteUser.mockImplementation(async (id: string) => {
    const err = state.deleteErrors[id];
    if (err) return { data: {}, error: err };
    return { data: {}, error: null };
  });
  mocks.createAdminClient.mockImplementation(() => ({
    auth: {
      admin: {
        deleteUser: mocks.deleteUser,
        getUserById: mocks.getUserById,
      },
    },
    from: (table: string) => {
      if (table === "profiles") {
        return makeTable(() => state.profiles as unknown as Record<string, unknown>[]);
      }
      if (table === "user_tenant_memberships") {
        if (!state.useMemberships) return {};
        return makeTable(
          () => state.memberships as unknown as Record<string, unknown>[],
          (matched) => {
            for (const m of matched as unknown as MembershipRow[]) {
              state.deletedMemberships.push({ user_id: m.user_id, tenant_id: m.tenant_id });
              state.memberships = state.memberships.filter(
                (r) => !(r.user_id === m.user_id && r.tenant_id === m.tenant_id)
              );
            }
          }
        );
      }
      if (table === "hotel_room_occupants") {
        return makeTable(
          () => state.roomOccupants as unknown as Record<string, unknown>[],
          (matched) => {
            for (const o of matched as unknown as RoomOccupantRow[]) {
              state.deletedRoomOccupants.push({ profile_id: o.profile_id, tenant_id: o.tenant_id });
              state.roomOccupants = state.roomOccupants.filter(
                (r) => !(r.profile_id === o.profile_id && r.tenant_id === o.tenant_id)
              );
            }
          }
        );
      }
      throw new Error(`tabel tak terduga: ${table}`);
    },
  }));
});

describe("bulkDeleteUsersAction", () => {
  it("menolak pengguna anonim/non-admin sebelum menyentuh service role", async () => {
    state.authenticated = false;
    const res = await bulkDeleteUsersAction({ ids: [USER_1, USER_2] });
    expect(res).toMatchObject({
      success: false,
      error: expect.stringContaining("admin"),
      deletedIds: [],
      unlinkedIds: [],
      failed: [],
    });
    expect(mocks.createAdminClient).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("menolak input tidak valid atau batch >= 10 tanpa frasa HAPUS sebelum menyentuh DB", async () => {
    expect((await bulkDeleteUsersAction({ ids: [] })).success).toBe(false);
    expect((await bulkDeleteUsersAction({ ids: ["bukan-uuid"] })).success).toBe(false);
    const tenIds = Array.from(
      { length: 10 },
      (_, i) => `99999999-9999-4999-8999-${String(i + 1).padStart(12, "0")}`
    );
    expect((await bulkDeleteUsersAction({ ids: tenIds })).success).toBe(false);
    expect((await bulkDeleteUsersAction({ ids: tenIds, confirmPhrase: "SALAH" })).success).toBe(false);
    expect(mocks.createAdminClient).not.toHaveBeenCalled();
  });

  it("menghapus banyak peserta sekaligus dan merevalidasi seluruh 5 path", async () => {
    const res = await bulkDeleteUsersAction({ ids: [USER_1, USER_2, USER_3] });
    expect(res.success).toBe(true);
    expect(res.deletedIds).toEqual(expect.arrayContaining([USER_1, USER_2, USER_3]));
    expect(res.unlinkedIds).toEqual([]);
    expect(res.failed).toEqual([]);
    expect(res.message).toBe("3 akun dihapus.");

    expect(mocks.revalidatePath).toHaveBeenCalledWith("/manajemen-user");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/kelola-daerah");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/dashboard");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/rekap-kehadiran");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/kelola-konten/kamar-hotel");
  });

  it("Admin Daerah: menghapus user wilayah sendiri dan menolak user lintas wilayah", async () => {
    state.isSuperAdmin = false;
    state.ownTenant = TENANT_JATIM;
    state.activeTenant = TENANT_JATIM;
    state.profiles = [
      { id: ME, role: "admin", tenant_id: TENANT_JATIM.id },
      { id: USER_1, role: "peserta", tenant_id: TENANT_JATIM.id },
      { id: USER_OTHER_TENANT, role: "peserta", tenant_id: TENANT_JABAR.id },
    ];

    const res = await bulkDeleteUsersAction({
      ids: [USER_1, USER_OTHER_TENANT],
      tenantId: TENANT_JATIM.id,
    });
    expect(res.success).toBe(true);
    expect(res.deletedIds).toEqual([USER_1]);
    expect(res.unlinkedIds).toEqual([]);
    expect(res.failed).toEqual([
      {
        id: USER_OTHER_TENANT,
        error: expect.stringContaining("wilayah Anda sendiri"),
      },
    ]);
    expect(mocks.deleteUser).toHaveBeenCalledTimes(1);
    expect(mocks.deleteUser).toHaveBeenCalledWith(USER_1);
  });

  it("melewati akun sendiri (ME) dalam batch sambil tetap menghapus akun lain yang valid", async () => {
    const res = await bulkDeleteUsersAction({ ids: [ME, USER_1] });
    expect(res.success).toBe(true);
    expect(res.deletedIds).toEqual([USER_1]);
    expect(res.failed).toEqual([
      { id: ME, error: "Anda tidak dapat menghapus akun Anda sendiri." },
    ]);
  });

  it("proteksi anti-TOCTOU: menghapus 2 admin aktif di tenant sama menyisakan 1 admin aktif terakhir", async () => {
    state.profiles = [
      { id: ADMIN_A, role: "admin", tenant_id: TENANT_JATIM.id },
      { id: ADMIN_B, role: "admin", tenant_id: TENANT_JATIM.id },
    ];
    state.memberships = [
      { user_id: ADMIN_A, tenant_id: TENANT_JATIM.id, role: "admin" },
      { user_id: ADMIN_B, tenant_id: TENANT_JATIM.id, role: "admin" },
    ];

    const res = await bulkDeleteUsersAction({ ids: [ADMIN_A, ADMIN_B] });
    expect(res.success).toBe(true);
    expect(res.deletedIds).toEqual([ADMIN_A]);
    expect(res.failed).toEqual([
      { id: ADMIN_B, error: "Tidak dapat menghapus admin terakhir yang aktif." },
    ]);
    expect(mocks.deleteUser).toHaveBeenCalledTimes(1);
    expect(mocks.deleteUser).toHaveBeenCalledWith(ADMIN_A);
  });

  it("Super Admin: melindungi admin aktif terakhir di setiap tenant secara independen", async () => {
    state.activeTenant = null; // Semua Daerah
    state.profiles = [
      { id: ADMIN_A, role: "admin", tenant_id: TENANT_JATIM.id },
      { id: ADMIN_B, role: "admin", tenant_id: TENANT_JATIM.id },
      { id: ADMIN_C, role: "admin", tenant_id: TENANT_JABAR.id },
    ];
    state.memberships = [
      { user_id: ADMIN_A, tenant_id: TENANT_JATIM.id, role: "admin" },
      { user_id: ADMIN_B, tenant_id: TENANT_JATIM.id, role: "admin" },
      { user_id: ADMIN_C, tenant_id: TENANT_JABAR.id, role: "admin" },
    ];

    const res = await bulkDeleteUsersAction({ ids: [ADMIN_A, ADMIN_B, ADMIN_C] });
    expect(res.success).toBe(true);
    expect(res.deletedIds).toEqual([ADMIN_A]);
    expect(res.failed).toHaveLength(2);
    expect(res.failed.map((f) => f.id)).toEqual(expect.arrayContaining([ADMIN_B, ADMIN_C]));
  });

  it("mencabut keanggotaan akun tautan tanpa menghapus akun Auth global", async () => {
    state.activeTenant = TENANT_JATIM;
    state.profiles = [
      { id: ME, role: "admin", tenant_id: TENANT_PUSAT.id },
      { id: USER_1, role: "peserta", tenant_id: TENANT_PUSAT.id }, // tautan di Jatim
    ];
    state.memberships = [
      { user_id: USER_1, tenant_id: TENANT_PUSAT.id, role: "peserta" },
      { user_id: USER_1, tenant_id: TENANT_JATIM.id, role: "peserta" },
    ];
    state.roomOccupants = [
      { profile_id: USER_1, tenant_id: TENANT_JATIM.id },
      { profile_id: USER_1, tenant_id: TENANT_PUSAT.id },
    ];

    const res = await bulkDeleteUsersAction({
      ids: [USER_1],
      tenantId: TENANT_JATIM.id,
    });
    expect(res.success).toBe(true);
    expect(res.deletedIds).toEqual([]);
    expect(res.unlinkedIds).toEqual([USER_1]);
    expect(res.failed).toEqual([]);
    expect(res.message).toBe("1 keanggotaan dilepas.");
    expect(mocks.deleteUser).not.toHaveBeenCalled();
    expect(state.deletedRoomOccupants).toEqual([
      { profile_id: USER_1, tenant_id: TENANT_JATIM.id },
    ]);
    expect(state.deletedMemberships).toEqual([
      { user_id: USER_1, tenant_id: TENANT_JATIM.id },
    ]);
  });

  it("batch campuran: hapus akun asal sekaligus lepas akun tautan", async () => {
    state.activeTenant = TENANT_JATIM;
    state.profiles = [
      { id: ME, role: "admin", tenant_id: TENANT_PUSAT.id },
      { id: USER_1, role: "peserta", tenant_id: TENANT_JATIM.id }, // asal Jatim -> hapus
      { id: USER_2, role: "peserta", tenant_id: TENANT_PUSAT.id }, // tautan di Jatim -> lepas
    ];
    state.memberships = [
      { user_id: USER_1, tenant_id: TENANT_JATIM.id, role: "peserta" },
      { user_id: USER_2, tenant_id: TENANT_PUSAT.id, role: "peserta" },
      { user_id: USER_2, tenant_id: TENANT_JATIM.id, role: "peserta" },
    ];

    const res = await bulkDeleteUsersAction({
      ids: [USER_1, USER_2],
      tenantId: TENANT_JATIM.id,
    });
    expect(res.success).toBe(true);
    expect(res.deletedIds).toEqual([USER_1]);
    expect(res.unlinkedIds).toEqual([USER_2]);
    expect(res.failed).toEqual([]);
    expect(res.message).toBe("1 akun dihapus, 1 keanggotaan dilepas.");
    expect(mocks.deleteUser).toHaveBeenCalledTimes(1);
    expect(mocks.deleteUser).toHaveBeenCalledWith(USER_1);
  });

  it("melindungi admin aktif terakhir lintas gabungan unlink + hapus akun dan multi-tenant membership", async () => {
    state.activeTenant = TENANT_JATIM;
    state.profiles = [
      // ADMIN_A adalah admin asal di Jabar, tapi juga ditautkan sebagai admin di Jatim.
      { id: ADMIN_A, role: "admin", tenant_id: TENANT_JABAR.id },
      // ADMIN_B adalah admin asal di Jatim.
      { id: ADMIN_B, role: "admin", tenant_id: TENANT_JATIM.id },
    ];
    state.memberships = [
      { user_id: ADMIN_A, tenant_id: TENANT_JABAR.id, role: "admin" },
      { user_id: ADMIN_A, tenant_id: TENANT_JATIM.id, role: "admin" },
      { user_id: ADMIN_B, tenant_id: TENANT_JATIM.id, role: "admin" },
    ];

    // ADMIN_A akan di-unlink dari Jatim (berhasil karena masih ada ADMIN_B),
    // lalu ADMIN_B akan dihapus dari Jatim (DITOLAK karena kini ADMIN_B satu-satunya admin aktif di Jatim).
    const res = await bulkDeleteUsersAction({
      ids: [ADMIN_A, ADMIN_B],
      tenantId: TENANT_JATIM.id,
    });
    expect(res.success).toBe(true);
    expect(res.unlinkedIds).toEqual([ADMIN_A]);
    expect(res.deletedIds).toEqual([]);
    expect(res.failed).toEqual([
      { id: ADMIN_B, error: "Tidak dapat menghapus admin terakhir yang aktif." },
    ]);
    expect(mocks.deleteUser).not.toHaveBeenCalled();
  });

  it("menangani kegagalan parsial dari Supabase Auth tanpa menggagalkan user lain", async () => {
    const errLog = vi.spyOn(console, "error").mockImplementation(() => {});
    state.deleteErrors[USER_2] = { code: "user_not_found", message: "not found" };

    const res = await bulkDeleteUsersAction({ ids: [USER_1, USER_2, USER_3] });
    expect(res.success).toBe(true);
    expect(res.deletedIds).toEqual(expect.arrayContaining([USER_1, USER_3]));
    expect(res.failed).toEqual([{ id: USER_2, error: "Pengguna tidak ditemukan." }]);
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/manajemen-user");
    errLog.mockRestore();
  });

  it("tidak memanggil revalidatePath bila semua target gagal diproses", async () => {
    const errLog = vi.spyOn(console, "error").mockImplementation(() => {});
    state.deleteErrors[USER_1] = { code: "user_not_found", message: "not found" };
    state.deleteErrors[USER_2] = { code: "user_not_found", message: "not found" };

    const res = await bulkDeleteUsersAction({ ids: [USER_1, USER_2] });
    expect(res.success).toBe(false);
    expect(res.deletedIds).toEqual([]);
    expect(res.unlinkedIds).toEqual([]);
    expect(res.failed).toHaveLength(2);
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
    errLog.mockRestore();
  });
});
