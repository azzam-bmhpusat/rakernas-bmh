import fs from "node:fs";
import path from "node:path";
import { describe, it, expect } from "vitest";
import {
  BULK_DELETE_CONFIRM_PHRASE,
  BULK_DELETE_MAX_IDS,
  bulkDeleteUsersSchema,
  createUserSchema,
  emailSchema,
  generatePassword,
  passwordSchema,
  roleSchema,
  updateUserSchema,
  userIdSchema,
} from "@/lib/user-schema";
import { isBanned, formatUserDate } from "@/lib/user-row";

describe("skema pengguna", () => {
  it("email dinormalkan (trim + huruf kecil) dan divalidasi", () => {
    expect(emailSchema.parse("  Panitia@BMH.or.id ")).toBe("panitia@bmh.or.id");
    for (const bad of ["", "tanpa-at", "a@", "@b.com", "a b@c.com"]) {
      expect(emailSchema.safeParse(bad).success, bad).toBe(false);
    }
  });

  it("kata sandi 8-72 karakter", () => {
    expect(passwordSchema.safeParse("1234567").success).toBe(false);
    expect(passwordSchema.safeParse("12345678").success).toBe(true);
    expect(passwordSchema.safeParse("x".repeat(72)).success).toBe(true);
    expect(passwordSchema.safeParse("x".repeat(73)).success).toBe(false);
  });

  it("peran hanya admin, peserta, atau user", () => {
    expect(roleSchema.safeParse("admin").success).toBe(true);
    expect(roleSchema.safeParse("peserta").success).toBe(true);
    expect(roleSchema.safeParse("user").success).toBe(true);
    expect(roleSchema.safeParse("superadmin").success).toBe(false);
    expect(roleSchema.safeParse("").success).toBe(false);
  });

  it("createUserSchema mewajibkan email, kata sandi, dan peran", () => {
    expect(createUserSchema.parse({ email: "A@b.co", password: "rahasia123", role: "admin" })).toEqual({
      email: "a@b.co",
      password: "rahasia123",
      role: "admin",
    });
    expect(createUserSchema.safeParse({ email: "a@b.co", password: "rahasia123" }).success).toBe(false);
  });

  it("updateUserSchema menolak perubahan kosong dan mengizinkan sebagian bidang", () => {
    expect(updateUserSchema.safeParse({}).success).toBe(false);
    expect(updateUserSchema.safeParse({ role: "user" }).success).toBe(true);
    expect(updateUserSchema.safeParse({ password: "pendek" }).success).toBe(false);
  });

  it("ID pengguna harus UUID", () => {
    expect(userIdSchema.safeParse("a14ef8fd-3f79-49ea-a11a-0fc919b23c92").success).toBe(true);
    expect(userIdSchema.safeParse("1; drop table").success).toBe(false);
  });

  it("generatePassword menghasilkan kata sandi acak yang lolos validasi", () => {
    const a = generatePassword();
    const b = generatePassword();
    expect(a).toHaveLength(14);
    expect(a).not.toBe(b);
    expect(a).not.toMatch(/[01OIl]/);
    expect(passwordSchema.safeParse(a).success).toBe(true);
    expect(generatePassword(20)).toHaveLength(20);
  });

  it("bulkDeleteUsersSchema memvalidasi batas jumlah, UUID, tenantId, dan frasa HAPUS", () => {
    const makeUuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
    const nineIds = Array.from({ length: 9 }, (_, i) => makeUuid(i + 1));
    const tenIds = Array.from({ length: 10 }, (_, i) => makeUuid(i + 1));

    expect(bulkDeleteUsersSchema.safeParse({ ids: [] }).success).toBe(false);
    expect(bulkDeleteUsersSchema.safeParse({ ids: ["bukan-uuid"] }).success).toBe(false);
    expect(
      bulkDeleteUsersSchema.safeParse({
        ids: Array.from({ length: BULK_DELETE_MAX_IDS + 1 }, (_, i) => makeUuid(i + 1)),
        confirmPhrase: BULK_DELETE_CONFIRM_PHRASE,
      }).success
    ).toBe(false);

    // 1–9 ID tanpa confirmPhrase diizinkan; tenantId opsional harus UUID valid.
    expect(bulkDeleteUsersSchema.safeParse({ ids: nineIds }).success).toBe(true);
    expect(bulkDeleteUsersSchema.safeParse({ ids: [makeUuid(1)], tenantId: makeUuid(99) }).success).toBe(true);
    expect(bulkDeleteUsersSchema.safeParse({ ids: [makeUuid(1)], tenantId: "invalid" }).success).toBe(false);

    // 10 item duplikat (< 10 unik) tidak wajib frasa konfirmasi.
    expect(bulkDeleteUsersSchema.safeParse({ ids: [...nineIds, nineIds[0]] }).success).toBe(true);

    // >= 10 ID unik wajib frasa HAPUS tepat (di-trim).
    expect(bulkDeleteUsersSchema.safeParse({ ids: tenIds }).success).toBe(false);
    expect(bulkDeleteUsersSchema.safeParse({ ids: tenIds, confirmPhrase: "hapus" }).success).toBe(false);
    expect(bulkDeleteUsersSchema.safeParse({ ids: tenIds, confirmPhrase: " HAPUS " }).success).toBe(true);
  });
});

describe("pembantu baris pengguna", () => {
  it("isBanned: hanya true bila banned_until di masa depan", () => {
    const now = Date.parse("2026-11-20T00:00:00Z");
    expect(isBanned(null, now)).toBe(false);
    expect(isBanned(undefined, now)).toBe(false);
    expect(isBanned("2026-01-01T00:00:00Z", now)).toBe(false);
    expect(isBanned("2126-01-01T00:00:00Z", now)).toBe(true);
    expect(isBanned("bukan-tanggal", now)).toBe(false);
  });

  it("formatUserDate: 'Belum pernah' bila kosong", () => {
    expect(formatUserDate(null)).toBe("Belum pernah");
    expect(formatUserDate("2026-12-08T03:00:00Z")).toContain("2026");
  });

  it("tabel manajemen user mengganti kolom Status Profil menjadi Peran", () => {
    const ui = fs.readFileSync(path.join(__dirname, "..", "components", "admin", "user-management.tsx"), "utf-8");
    expect(ui).not.toContain(">Status Profil<");
    expect(ui).toContain(">Peran<");
    expect(ui).toContain("<RoleBadge role={u.role} />");
  });

  it("tabel manajemen user menampilkan kolom Jabatan di sebelah kanan Perwakilan Daerah", () => {
    const ui = fs.readFileSync(path.join(__dirname, "..", "components", "admin", "user-management.tsx"), "utf-8");
    const daerahIdx = ui.indexOf(">Perwakilan Daerah<");
    const jabatanIdx = ui.indexOf(">Jabatan<");
    const kamarIdx = ui.indexOf(">Kamar<");
    expect(daerahIdx).toBeGreaterThan(-1);
    expect(jabatanIdx).toBeGreaterThan(daerahIdx);
    expect(kamarIdx).toBeGreaterThan(jabatanIdx);
    expect(ui).toContain('u.profile.jabatan ?? "—"');
    expect(ui).toContain("colSpan={8}");
  });

  it("filter kelengkapan profil menggantikan filter semua kamar dengan default Semua user", () => {
    const ui = fs.readFileSync(path.join(__dirname, "..", "components", "admin", "user-management.tsx"), "utf-8");
    expect(ui).toContain('label="Filter kelengkapan profil"');
    expect(ui).toContain('"Semua user"');
    expect(ui).toContain('"Profil lengkap"');
    expect(ui).toContain('"Profil tidak lengkap"');
    expect(ui).not.toContain('label="Filter kamar"');
    expect(ui).not.toContain('"Semua kamar"');
    expect(ui).not.toContain('"Sudah ada kamar"');
    expect(ui).not.toContain('"Belum ada kamar"');
  });
});
