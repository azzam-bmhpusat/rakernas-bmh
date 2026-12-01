import { describe, expect, it } from "vitest";
import { hasSiteWideAccess, ROLE_LABEL, roleSchema, toUserRole, USER_ROLES } from "@/lib/user-schema";
import { ALL_JABATAN, filterUsers } from "@/lib/user-row";

describe("role direksi_pengurus & pengawas_pembina", () => {
  it("dikenali sebagai role valid dengan label baru", () => {
    expect(USER_ROLES).toContain("direksi_pengurus");
    expect(USER_ROLES).toContain("pengawas_pembina");
    expect(USER_ROLES).not.toContain("direktur");
    expect(USER_ROLES).not.toContain("pengurus");
    expect(toUserRole("pengawas_pembina")).toBe("pengawas_pembina");
    expect(roleSchema.parse("direksi_pengurus")).toBe("direksi_pengurus");
    expect(ROLE_LABEL.direksi_pengurus).toBe("Direksi & Pengurus");
    expect(ROLE_LABEL.pengawas_pembina).toBe("Pengawas & Pembina");
  });

  it("punya akses semua halaman situs, bukan peserta/user/admin", () => {
    expect(hasSiteWideAccess("pengawas_pembina")).toBe(true);
    expect(hasSiteWideAccess("direksi_pengurus")).toBe(true);
    expect(hasSiteWideAccess("peserta")).toBe(false);
    expect(hasSiteWideAccess("user")).toBe(false);
    expect(hasSiteWideAccess("admin")).toBe(false);
  });

  it("bisa difilter di manajemen user", () => {
    const users = (["pengawas_pembina", "direksi_pengurus", "peserta"] as const).map((role, i) => ({
      email: `u${i}@bmh.or.id`,
      role,
      banned: false,
      profile: {},
    }));
    const result = filterUsers(users as never, { status: "pengawas_pembina", jabatan: ALL_JABATAN, q: "" });
    expect(result.map((u: { role: string }) => u.role)).toEqual(["pengawas_pembina"]);
  });
});
