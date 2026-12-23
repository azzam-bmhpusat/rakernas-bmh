import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  cookieValues: new Map<string, string>(),
  authUser: null as { id: string; email: string } | null,
  scopeData: null as
    | {
        is_admin: boolean;
        is_super_admin: boolean;
        tenant_slug: string | null;
        tenant_active: boolean;
      }
    | null,
  tenants: new Map<
    string,
    { id: string; slug: string; nama: string; kota: string | null; isPusat: boolean; isActive: boolean }
  >(),
  publicQuery: {
    from: vi.fn(),
    select: vi.fn(),
    eq: vi.fn(),
    not: vi.fn(),
    or: vi.fn(),
    order: vi.fn(),
    range: vi.fn(),
    abortSignal: vi.fn(),
  },
  adminProfiles: new Map<string, { id: string; tenant_id: string; role: string; email: string; nama: string; perwakilan_daerah: string | null }>(),
  updateCalls: [] as Array<{ id: string; values: Record<string, unknown> }>,
  getUserById: vi.fn(),
}));

vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-forwarded-for": "10.9.9.9" }),
  cookies: async () => ({
    get: (name: string) =>
      mocks.cookieValues.has(name) ? { name, value: mocks.cookieValues.get(name)! } : undefined,
    getAll: () =>
      Array.from(mocks.cookieValues.entries()).map(([name, value]) => ({ name, value })),
  }),
}));

vi.mock("@/lib/supabase/server", () => ({
  createPublicServerClient: () => mocks.publicQuery,
  createClient: async () => ({
    auth: {
      getUser: async () => ({ data: { user: mocks.authUser }, error: null }),
    },
    rpc: async (fn: string) => {
      if (fn === "get_my_admin_scope") {
        return { data: mocks.scopeData ? [mocks.scopeData] : [], error: null };
      }
      return { data: false, error: null };
    },
  }),
}));

vi.mock("@/lib/tenant-server", () => ({
  getTenantBySlug: async (slug?: string | null) => {
    const clean = slug?.trim().toLowerCase() || "pusat";
    return mocks.tenants.get(clean) ?? null;
  },
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    auth: { admin: { getUserById: mocks.getUserById } },
    from: (table: string) => {
      if (table !== "profiles") {
        return {
          select: () => ({ in: () => ({ not: () => ({ abortSignal: async () => ({ data: [], error: null }) }) }) }),
        };
      }
      let mode: "select" | "update" = "select";
      let updateValues: Record<string, unknown> = {};
      const filters: Record<string, unknown> = {};
      const builder: Record<string, unknown> = {
        select: () => builder,
        update: (vals: Record<string, unknown>) => {
          mode = "update";
          updateValues = vals;
          return builder;
        },
        eq: (col: string, val: unknown) => {
          filters[col] = val;
          return builder;
        },
        in: () => builder,
        not: () => builder,
        abortSignal: async () => ({ data: [], error: null }),
        maybeSingle: async () => {
          const row = mocks.adminProfiles.get(String(filters.id));
          if (!row) return { data: null, error: null };
          if (filters.role && row.role !== filters.role) return { data: null, error: null };
          if (filters.tenant_id && row.tenant_id !== filters.tenant_id) return { data: null, error: null };
          if (mode === "update") {
            mocks.updateCalls.push({ id: row.id, values: updateValues });
            return { data: { email: row.email }, error: null };
          }
          return { data: row, error: null };
        },
      };
      return builder;
    },
  }),
}));

import {
  extractPublicRouteTenant,
  resolveTenantPublicRedirect,
  sanitizeTenantNextPath,
} from "@/lib/tenant-access";
import { GET as guestSearchGET } from "@/app/api/guests/search/route";
import { loadParticipant, submitParticipantForm } from "@/app/(site)/form/actions";

const PUSAT = { id: "t-pusat", slug: "pusat", nama: "BMH Pusat", kota: "Jakarta", isPusat: true, isActive: true };
const ACEH = { id: "t-aceh", slug: "aceh", nama: "BMH Aceh", kota: "Banda Aceh", isPusat: false, isActive: true };
const BALI = { id: "t-bali", slug: "bali", nama: "BMH Bali", kota: "Denpasar", isPusat: false, isActive: true };

const ACEH_PESERTA_ID = "11111111-1111-4111-8111-111111111111";
const BALI_PESERTA_ID = "22222222-2222-4222-8222-222222222222";

beforeAll(() => {
  process.env.ABSEN_TOKEN_SECRET = "test-absen-secret-1234567890";
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.cookieValues.clear();
  mocks.authUser = null;
  mocks.scopeData = null;
  mocks.updateCalls = [];
  mocks.tenants.clear();
  mocks.tenants.set("pusat", PUSAT);
  mocks.tenants.set("aceh", ACEH);
  mocks.tenants.set("bali", BALI);

  mocks.adminProfiles.clear();
  mocks.adminProfiles.set(ACEH_PESERTA_ID, {
    id: ACEH_PESERTA_ID,
    tenant_id: ACEH.id,
    role: "peserta",
    email: "peserta@aceh.bmh.or.id",
    nama: "Ahmad Aceh",
    perwakilan_daerah: "Aceh",
  });
  mocks.adminProfiles.set(BALI_PESERTA_ID, {
    id: BALI_PESERTA_ID,
    tenant_id: BALI.id,
    role: "peserta",
    email: "peserta@bali.bmh.or.id",
    nama: "Budi Bali",
    perwakilan_daerah: "Bali",
  });

  for (const method of ["from", "select", "eq", "not", "or", "order", "range"] as const) {
    mocks.publicQuery[method].mockReturnValue(mocks.publicQuery);
  }
  mocks.publicQuery.abortSignal.mockResolvedValue({ data: [], count: 0, error: null });
});

describe("extractPublicRouteTenant", () => {
  it("memetakan rute publik Pusat, daerah, form, display, dan rute bersama dengan tepat", () => {
    expect(extractPublicRouteTenant("/")).toEqual({ kind: "home", targetSlug: "pusat" });
    expect(extractPublicRouteTenant("/form")).toEqual({ kind: "form", targetSlug: "pusat" });
    expect(extractPublicRouteTenant("/form-data-direksi")).toEqual({ kind: "pusat-only", targetSlug: "pusat" });
    expect(extractPublicRouteTenant("/peraturan-acara")).toEqual({ kind: "pusat-only", targetSlug: "pusat" });
    expect(extractPublicRouteTenant("/display")).toEqual({ kind: "display", targetSlug: "pusat" });
    expect(extractPublicRouteTenant("/display", new URLSearchParams("daerah=bali"))).toEqual({
      kind: "display",
      targetSlug: "bali",
    });
    expect(extractPublicRouteTenant("/display-absen")).toEqual({ kind: "display-absen", targetSlug: "pusat" });

    expect(extractPublicRouteTenant("/aceh")).toEqual({ kind: "home", targetSlug: "aceh" });
    expect(extractPublicRouteTenant("/aceh/")).toEqual({ kind: "home", targetSlug: "aceh" });
    expect(extractPublicRouteTenant("/aceh/form")).toEqual({ kind: "form", targetSlug: "aceh" });
    expect(extractPublicRouteTenant("/aceh/display")).toEqual({ kind: "display", targetSlug: "aceh" });
    expect(extractPublicRouteTenant("/aceh/display-absen")).toEqual({ kind: "display-absen", targetSlug: "aceh" });

    // Rute bersama / terautentikasi tidak dianggap rute publik ber-tenant
    expect(extractPublicRouteTenant("/login")).toBeNull();
    expect(extractPublicRouteTenant("/profile")).toBeNull();
    expect(extractPublicRouteTenant("/informasi-kamar-hotel")).toBeNull();
    expect(extractPublicRouteTenant("/kedatangan-peserta")).toBeNull();
    expect(extractPublicRouteTenant("/publikasi/notula-rapat")).toBeNull();
    expect(extractPublicRouteTenant("/kebijakan-privasi")).toBeNull();
    expect(extractPublicRouteTenant("/dashboard")).toBeNull();
    expect(extractPublicRouteTenant("/absen")).toBeNull();
  });
});

describe("resolveTenantPublicRedirect", () => {
  it("mengizinkan pengunjung anonim & Super Admin Pusat mengakses seluruh halaman publik", () => {
    const anon = { user: null, isSuperAdmin: false, tenantSlug: null };
    expect(resolveTenantPublicRedirect("/", undefined, anon)).toBeNull();
    expect(resolveTenantPublicRedirect("/aceh", undefined, anon)).toBeNull();
    expect(resolveTenantPublicRedirect("/bali/form", undefined, anon)).toBeNull();

    const superAdmin = { user: { id: "sa" }, isSuperAdmin: true, tenantSlug: "pusat" };
    expect(resolveTenantPublicRedirect("/", undefined, superAdmin)).toBeNull();
    expect(resolveTenantPublicRedirect("/aceh", undefined, superAdmin)).toBeNull();
    expect(resolveTenantPublicRedirect("/bali/display", undefined, superAdmin)).toBeNull();
  });

  it("mengunci akun daerah (aceh) hanya pada halaman publik miliknya sendiri", () => {
    const acehUser = { user: { id: "u-aceh" }, isSuperAdmin: false, tenantSlug: "aceh" };

    // Milik sendiri -> diizinkan
    expect(resolveTenantPublicRedirect("/aceh", undefined, acehUser)).toBeNull();
    expect(resolveTenantPublicRedirect("/aceh/form", undefined, acehUser)).toBeNull();
    expect(resolveTenantPublicRedirect("/aceh/display", undefined, acehUser)).toBeNull();
    expect(resolveTenantPublicRedirect("/display", new URLSearchParams("daerah=aceh"), acehUser)).toBeNull();

    // Lintas tenant -> redirect ke halaman setara milik aceh
    expect(resolveTenantPublicRedirect("/", undefined, acehUser)).toBe("/aceh");
    expect(resolveTenantPublicRedirect("/bali", undefined, acehUser)).toBe("/aceh");
    expect(resolveTenantPublicRedirect("/peraturan-acara", undefined, acehUser)).toBe("/aceh");
    expect(resolveTenantPublicRedirect("/form-data-direksi", undefined, acehUser)).toBe("/aceh");
    expect(resolveTenantPublicRedirect("/form", undefined, acehUser)).toBe("/aceh/form");
    expect(resolveTenantPublicRedirect("/bali/form", undefined, acehUser)).toBe("/aceh/form");
    expect(resolveTenantPublicRedirect("/display", undefined, acehUser)).toBe("/aceh/display");
    expect(resolveTenantPublicRedirect("/display", new URLSearchParams("daerah=bali&sesi=3"), acehUser)).toBe(
      "/aceh/display?sesi=3"
    );
    expect(resolveTenantPublicRedirect("/bali/display", undefined, acehUser)).toBe("/aceh/display");
    expect(resolveTenantPublicRedirect("/display-absen", undefined, acehUser)).toBe("/aceh/display");
    expect(resolveTenantPublicRedirect("/aceh/display-absen", undefined, acehUser)).toBe("/aceh/display");

    // Rute bersama tetap bebas
    expect(resolveTenantPublicRedirect("/profile", undefined, acehUser)).toBeNull();
    expect(resolveTenantPublicRedirect("/informasi-kamar-hotel", undefined, acehUser)).toBeNull();
    expect(resolveTenantPublicRedirect("/publikasi/notula-rapat", undefined, acehUser)).toBeNull();
  });

  it("mengunci akun peserta Pusat (non-Super Admin) agar tidak mengakses halaman publik daerah", () => {
    const pusatPeserta = { user: { id: "u-pusat" }, isSuperAdmin: false, tenantSlug: "pusat" };

    expect(resolveTenantPublicRedirect("/", undefined, pusatPeserta)).toBeNull();
    expect(resolveTenantPublicRedirect("/form", undefined, pusatPeserta)).toBeNull();
    expect(resolveTenantPublicRedirect("/peraturan-acara", undefined, pusatPeserta)).toBeNull();
    expect(resolveTenantPublicRedirect("/display", undefined, pusatPeserta)).toBeNull();
    expect(resolveTenantPublicRedirect("/display-absen", undefined, pusatPeserta)).toBeNull();

    expect(resolveTenantPublicRedirect("/aceh", undefined, pusatPeserta)).toBe("/");
    expect(resolveTenantPublicRedirect("/aceh/form", undefined, pusatPeserta)).toBe("/form");
    expect(resolveTenantPublicRedirect("/aceh/display", new URLSearchParams("sesi=2"), pusatPeserta)).toBe(
      "/display?sesi=2"
    );
    expect(resolveTenantPublicRedirect("/display", new URLSearchParams("daerah=aceh"), pusatPeserta)).toBe("/display");
    expect(resolveTenantPublicRedirect("/aceh/display-absen", undefined, pusatPeserta)).toBe("/display-absen");
  });

  it("mengizinkan akun multi-tenant mengakses seluruh wilayah keanggotaannya dan tetap memblokir wilayah lain", () => {
    const multiUser = {
      user: { id: "u-multi" },
      isSuperAdmin: false,
      tenantSlug: "pusat",
      allowedTenantSlugs: ["pusat", "aceh"],
    };

    expect(resolveTenantPublicRedirect("/", undefined, multiUser)).toBeNull();
    expect(resolveTenantPublicRedirect("/aceh", undefined, multiUser)).toBeNull();
    expect(resolveTenantPublicRedirect("/aceh/form", undefined, multiUser)).toBeNull();
    expect(resolveTenantPublicRedirect("/aceh/display", undefined, multiUser)).toBeNull();
    expect(resolveTenantPublicRedirect("/bali", undefined, multiUser)).toBe("/");
    expect(resolveTenantPublicRedirect("/bali/form", undefined, multiUser)).toBe("/form");
  });
});

describe("sanitizeTenantNextPath", () => {
  it("mengarahkan ?next= lintas tenant ke halaman tenant sendiri saat login", () => {
    const acehUser = { user: { id: "u-aceh" }, isSuperAdmin: false, tenantSlug: "aceh" };
    expect(sanitizeTenantNextPath("/bali#rundown", acehUser)).toBe("/aceh#rundown");
    expect(sanitizeTenantNextPath("/#rundown", acehUser)).toBe("/aceh#rundown");
    expect(sanitizeTenantNextPath("/informasi-kamar-hotel", acehUser)).toBe("/informasi-kamar-hotel");
    expect(sanitizeTenantNextPath("//evil.com", acehUser)).toBe("/profile");
  });
});

describe("GET /api/guests/search tenant isolation", () => {
  it("menolak 403 bila user login meminta daftar tamu wilayah lain dan mengizinkan wilayah sendiri", async () => {
    mocks.authUser = { id: "u-aceh", email: "admin@aceh.bmh.or.id" };
    mocks.scopeData = { is_admin: true, is_super_admin: false, tenant_slug: "aceh", tenant_active: true };
    const authHeaders = { cookie: "sb-test-auth-token=abc" };

    const crossBali = await guestSearchGET(
      new Request("http://localhost/api/guests/search?q=Ahmad&daerah=bali", { headers: authHeaders })
    );
    expect(crossBali.status).toBe(403);

    const crossPusat = await guestSearchGET(
      new Request("http://localhost/api/guests/search?q=Ahmad", { headers: authHeaders })
    );
    expect(crossPusat.status).toBe(403);

    const ownAceh = await guestSearchGET(
      new Request("http://localhost/api/guests/search?q=Ahmad&daerah=aceh", { headers: authHeaders })
    );
    expect(ownAceh.status).toBe(200);
  });

  it("mengizinkan Super Admin Pusat melakukan pencarian di wilayah mana pun", async () => {
    mocks.authUser = { id: "u-sa", email: "super@bmh.or.id" };
    mocks.scopeData = { is_admin: true, is_super_admin: true, tenant_slug: "pusat", tenant_active: true };
    const res = await guestSearchGET(
      new Request("http://localhost/api/guests/search?q=Ahmad&daerah=bali", {
        headers: { cookie: "sb-test-auth-token=abc" },
      })
    );
    expect(res.status).toBe(200);
  });

  it("mengizinkan user multi-tenant mencari peserta di seluruh wilayah keanggotaannya dan menolak wilayah lain", async () => {
    mocks.authUser = { id: "u-multi", email: "multi@bmh.or.id" };
    mocks.scopeData = {
      is_admin: false,
      is_super_admin: false,
      tenant_slug: "pusat",
      tenant_active: true,
      allowed_tenant_slugs: ["pusat", "aceh"],
    } as typeof mocks.scopeData;
    const authHeaders = { cookie: "sb-test-auth-token=abc" };

    expect(
      (await guestSearchGET(new Request("http://localhost/api/guests/search?q=Ahmad&daerah=aceh", { headers: authHeaders }))).status
    ).toBe(200);
    expect(
      (await guestSearchGET(new Request("http://localhost/api/guests/search?q=Ahmad", { headers: authHeaders }))).status
    ).toBe(200);
    expect(
      (await guestSearchGET(new Request("http://localhost/api/guests/search?q=Ahmad&daerah=bali", { headers: authHeaders }))).status
    ).toBe(403);
  });
});

describe("app/(site)/form/actions.ts tenant isolation & regional schema", () => {
  function regionalForm() {
    const fd = new FormData();
    fd.set("id", ACEH_PESERTA_ID);
    fd.set("role", "peserta");
    fd.set("daerahSlug", "aceh");
    fd.set("jabatan", "Ketua Perwakilan");
    fd.set("no_whatsapp", "081234567890");
    fd.set("regionalPassword", "diabaikan");
    return fd;
  }

  it.each([
    ["default-2027", "aceh", true],
    ["custom", "aceh", false],
    [undefined, "aceh", false],
    ["default-2027", "bali", false],
  ] as const)("hanya memberi sandi bawaan terverifikasi (%s, %s)", async (status, slug, show) => {
    const tenant_id = mocks.tenants.get(slug)!.id;
    mocks.getUserById.mockResolvedValueOnce({
      data: { user: {
        id: ACEH_PESERTA_ID,
        email: "peserta@aceh.bmh.or.id",
        app_metadata: { tenant_id, rakerwil_password: status },
        user_metadata: { rakerwil_password: "default-2027" },
      } },
      error: null,
    });
    const result = await submitParticipantForm(null, regionalForm());
    expect(result.success).toBe(true);
    expect(result.regionalPassword).toBe(show ? "rakerwil2027" : undefined);
  });

  it("tetap sukses tanpa sandi saat pembacaan Auth gagal", async () => {
    mocks.getUserById.mockRejectedValueOnce(new Error("Auth offline"));
    expect(await submitParticipantForm(null, regionalForm())).toEqual({
      success: true, email: "peserta@aceh.bmh.or.id",
    });
  });

  it("menolak loadParticipant & submitParticipantForm lintas tenant (anti-IDOR)", async () => {
    const loadWrong = await loadParticipant(BALI_PESERTA_ID, "peserta", "aceh");
    expect(loadWrong.success).toBe(false);

    const fd = new FormData();
    fd.set("id", BALI_PESERTA_ID);
    fd.set("role", "peserta");
    fd.set("daerahSlug", "aceh");
    fd.set("jabatan", "Ketua");
    fd.set("no_whatsapp", "081234567890");
    const submitWrong = await submitParticipantForm(null, fd);
    expect(submitWrong.success).toBe(false);
    expect(mocks.updateCalls).toHaveLength(0);
  });

  it("mengizinkan submit form peserta daerah tanpa ukuran_baju & rencana_kedatangan", async () => {
    mocks.getUserById.mockResolvedValueOnce({ data: { user: null }, error: null });
    const ok = await submitParticipantForm(null, regionalForm());
    expect(ok).toEqual({ success: true, email: "peserta@aceh.bmh.or.id" });
    expect(mocks.updateCalls).toEqual([
      {
        id: ACEH_PESERTA_ID,
        values: { jabatan: "Ketua Perwakilan", no_whatsapp: "081234567890" },
      },
    ]);
  });
});
