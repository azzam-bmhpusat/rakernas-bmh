import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  signIn: vi.fn(),
  checkAdmin: vi.fn(),
  deleteCookie: vi.fn(),
}));

vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => ({ delete: mocks.deleteCookie }) }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { signInWithPassword: mocks.signIn, signOut: vi.fn() } }),
}));
vi.mock("@/lib/auth/admin", () => ({
  checkAdmin: mocks.checkAdmin,
  checkAdminScope: async () => {
    const res = await mocks.checkAdmin();
    return {
      user: res.user,
      isAdmin: res.isAdmin,
      isSuperAdmin: false,
      tenantSlug: null,
      tenantActive: true,
    };
  },
}));

import { loginUser } from "@/app/(site)/login/actions";

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [k, v] of Object.entries(values)) data.set(k, v);
  return data;
}

describe("loginUser: satu pintu login untuk peserta dan admin", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.signIn.mockResolvedValue({ error: null });
  });

  it("admin tanpa ?next= diarahkan ke /dashboard dan cookie daerah dibersihkan", async () => {
    mocks.checkAdmin.mockResolvedValue({ user: {}, isAdmin: true });
    const res = await loginUser(null, form({ email: "a@bmh.or.id", password: "x" }));
    expect(res).toEqual({ success: true, next: "/dashboard" });
    expect(mocks.deleteCookie).toHaveBeenCalledWith("admin_active_tenant");
  });

  it("peserta tanpa ?next= diarahkan ke /profile", async () => {
    mocks.checkAdmin.mockResolvedValue({ user: {}, isAdmin: false });
    const res = await loginUser(null, form({ email: "p@bmh.or.id", password: "x" }));
    expect(res).toEqual({ success: true, next: "/profile" });
    expect(mocks.deleteCookie).toHaveBeenCalledWith("member_active_tenant");
    expect(mocks.deleteCookie).not.toHaveBeenCalledWith("admin_active_tenant");
  });

  it("?next= relatif dipertahankan; ?next= eksternal ditolak", async () => {
    mocks.checkAdmin.mockResolvedValue({ user: {}, isAdmin: true });
    const ok = await loginUser(null, form({ email: "a@bmh.or.id", password: "x", next: "/rekap-kehadiran" }));
    expect(ok.next).toBe("/rekap-kehadiran");
    const evil = await loginUser(null, form({ email: "a@bmh.or.id", password: "x", next: "//evil.com" }));
    expect(evil.next).toBe("/dashboard");
  });

  it("kredensial salah ditolak tanpa cek admin", async () => {
    mocks.signIn.mockResolvedValue({ error: { message: "bad" } });
    const res = await loginUser(null, form({ email: "a@bmh.or.id", password: "salah" }));
    expect(res.success).toBe(false);
    expect(mocks.checkAdmin).not.toHaveBeenCalled();
  });
});
