import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const USER_ID = "66666666-6666-4666-8666-666666666666";
const PUSAT_ID = "11111111-1111-4111-8111-111111111111";
const PUSAT = { id: PUSAT_ID, slug: "pusat", nama: "BMH Pusat (Nasional)", kota: "Jakarta", isPusat: true, isActive: true };

const mocks = vi.hoisted(() => ({
  access: vi.fn(),
  getAdminUser: vi.fn(),
  upload: vi.fn(),
  remove: vi.fn(),
  bucket: vi.fn(),
  insert: vi.fn(),
  deleteResult: vi.fn(),
  deleteEq: vi.fn(),
  revalidatePath: vi.fn(),
  updateTag: vi.fn(),
}));

vi.mock("@/lib/auth/member-access", () => ({ checkMemberAccess: mocks.access }));
vi.mock("@/lib/auth/admin", () => ({ getAdminUser: mocks.getAdminUser }));
vi.mock("@/lib/auth/admin-context", () => ({
  assertTenantAccess: (ctx: { isSuperAdmin: boolean; ownTenant: { id: string } }, id?: string | null) =>
    Boolean(id && (ctx.isSuperAdmin || ctx.ownTenant.id === id)),
  getAdminContext: async () => {
    const u = await mocks.getAdminUser();
    if (!u) return null;
    return { user: u, isSuperAdmin: true, ownTenant: PUSAT, activeTenant: PUSAT, activeTenantId: PUSAT.id, isAllScope: false, allTenants: [PUSAT] };
  },
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({}) }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    storage: {
      from: (bucket: string) => {
        mocks.bucket(bucket);
        return { upload: mocks.upload, remove: mocks.remove };
      },
    },
    from: (table: string) => ({
      insert: (values: unknown) => mocks.insert(table, values),
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: { id: 5, tenant_id: PUSAT_ID, storage_path: `kontribusi/${USER_ID}/a.webp` }, error: null }),
        }),
      }),
      delete: () => {
        const b: Record<string, unknown> = {};
        b.eq = (col: string, val: unknown) => {
          if (col === "id") mocks.deleteEq(table, col, val);
          return b;
        };
        b.select = () => ({ maybeSingle: mocks.deleteResult });
        return b;
      },
    }),
  }),
}));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath, updateTag: mocks.updateTag }));

import { deleteContribution, uploadContribution } from "@/app/(site)/publikasi/foto-galeri-kegiatan/actions";

const user = { id: USER_ID, email: "budi.santoso@bmh.or.id" };
const okAccess = (profile: { nama: string | null; nama_google: string | null } = { nama: "Budi Santoso", nama_google: null }) => ({
  user, isAdmin: false, isSuperAdmin: false, status: "ok", profile, tenantId: PUSAT_ID, tenant: PUSAT,
});

function form(file: unknown) {
  const fd = new FormData();
  if (file) fd.set("foto", file as File);
  return fd;
}
const jpeg = () => new File([new Uint8Array(1024)], "foto.jpg", { type: "image/jpeg" });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.upload.mockResolvedValue({ error: null });
  mocks.remove.mockResolvedValue({ error: null });
  mocks.insert.mockResolvedValue({ error: null });
});

describe("uploadContribution", () => {
  it("menolak bila belum login atau role user", async () => {
    for (const status of ["login", "not_participant"] as const) {
      mocks.access.mockResolvedValueOnce({ user: status === "login" ? null : user, isAdmin: false, status, profile: null });
      const res = await uploadContribution(form(jpeg()));
      expect(res.success).toBe(false);
    }
    expect(mocks.upload).not.toHaveBeenCalled();
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("menolak format file yang tidak didukung", async () => {
    mocks.access.mockResolvedValue(okAccess());
    const res = await uploadContribution(form(new File(["x"], "a.gif", { type: "image/gif" })));
    expect(res).toEqual({ success: false, error: "Format gambar harus JPG, PNG, atau WebP." });
    expect(mocks.upload).not.toHaveBeenCalled();
  });

  it("menyimpan foto di kontribusi/<uid>/ dengan nama pengunggah", async () => {
    mocks.access.mockResolvedValue(okAccess());
    const res = await uploadContribution(form(jpeg()));
    expect(res).toEqual({ success: true });
    expect(mocks.bucket).toHaveBeenCalledWith("konten");
    const path = mocks.upload.mock.calls[0][0] as string;
    expect(path).toMatch(new RegExp(`^kontribusi/${USER_ID}/[0-9a-f-]{36}\\.jpg$`));
    expect(mocks.insert).toHaveBeenCalledWith("gallery_contributions", {
      tenant_id: PUSAT_ID, uploader_id: USER_ID, uploader_name: "Budi Santoso", storage_path: path,
    });
    expect(mocks.updateTag).toHaveBeenCalledWith(`content-kontribusi:${PUSAT_ID}`);
    expect(mocks.updateTag).toHaveBeenCalledWith("content-kontribusi");
  });

  it("nama cadangan: nama Google lalu bagian depan email", async () => {
    mocks.access.mockResolvedValueOnce(okAccess({ nama: null, nama_google: "Budi G" }));
    await uploadContribution(form(jpeg()));
    expect(mocks.insert.mock.calls[0][1]).toMatchObject({ uploader_name: "Budi G" });
    mocks.access.mockResolvedValueOnce(okAccess({ nama: "  ", nama_google: null }));
    await uploadContribution(form(jpeg()));
    expect(mocks.insert.mock.calls[1][1]).toMatchObject({ uploader_name: "budi.santoso" });
  });

  it("menghapus objek storage bila insert DB gagal", async () => {
    mocks.access.mockResolvedValue(okAccess());
    mocks.insert.mockResolvedValue({ error: { message: "boom" } });
    const res = await uploadContribution(form(jpeg()));
    expect(res.success).toBe(false);
    expect(mocks.remove).toHaveBeenCalledWith([mocks.upload.mock.calls[0][0]]);
    expect(mocks.updateTag).not.toHaveBeenCalled();
  });
});

describe("deleteContribution", () => {
  it("non-admin ditolak tanpa menyentuh DB", async () => {
    mocks.getAdminUser.mockResolvedValue(null);
    const res = await deleteContribution(5);
    expect(res).toEqual({ success: false, error: "Hanya admin yang dapat menghapus foto." });
    expect(mocks.deleteEq).not.toHaveBeenCalled();
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it("admin menghapus baris lalu objek storage", async () => {
    mocks.getAdminUser.mockResolvedValue({ id: "admin" });
    mocks.deleteResult.mockResolvedValue({ data: { storage_path: `kontribusi/${USER_ID}/a.webp` }, error: null });
    const res = await deleteContribution(5);
    expect(res).toEqual({ success: true });
    expect(mocks.deleteEq).toHaveBeenCalledWith("gallery_contributions", "id", 5);
    expect(mocks.remove).toHaveBeenCalledWith([`kontribusi/${USER_ID}/a.webp`]);
    expect(mocks.updateTag).toHaveBeenCalledWith("content-kontribusi");
  });

  it("id tidak valid ditolak", async () => {
    mocks.getAdminUser.mockResolvedValue({ id: "admin" });
    expect((await deleteContribution("abc")).success).toBe(false);
    expect(mocks.deleteEq).not.toHaveBeenCalled();
  });
});
