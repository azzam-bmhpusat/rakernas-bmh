import { describe, expect, it, vi } from "vitest";
import { migrateVerifiedRegionalAccount, type VerifiedRegionalAccount } from "@/lib/participant-account";

const account: VerifiedRegionalAccount = {
  id: "peserta", tenantId: "wilayah-1", authUpdatedAt: "2026-12-22T12:00:00Z", verifiedOldDefault: true,
};

function setup() {
  const user = {
    id: account.id,
    updated_at: account.authUpdatedAt,
    app_metadata: { tenant_id: account.tenantId } as Record<string, string>,
  };
  const profile = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data: { id: account.id } }),
  };
  const admin = {
    getUserById: vi.fn().mockResolvedValue({ data: { user } }),
    updateUserById: vi.fn().mockImplementation(async (_, { app_metadata }) => {
      Object.assign(user.app_metadata, app_metadata);
      return { data: { user } };
    }),
  };
  const db = { from: () => profile, auth: { admin } } as never;
  return { user, profile, admin, db };
}

describe("pembaruan bertahap akun Rakerwil", () => {
  it("memeriksa ulang wilayah dan peran, hanya menerapkan satu kali", async () => {
    const { db, profile, admin } = setup();
    expect(await migrateVerifiedRegionalAccount(db, account, false)).toBe("eligible");
    expect(profile.eq).toHaveBeenCalledWith("role", "peserta");
    expect(profile.eq).toHaveBeenCalledWith("tenant_id", account.tenantId);
    expect(profile.eq).toHaveBeenCalledWith("tenants.is_pusat", false);
    expect(admin.updateUserById).not.toHaveBeenCalled();
    expect(await migrateVerifiedRegionalAccount(db, account, true)).toBe("updated");
    expect(await migrateVerifiedRegionalAccount(db, account, true)).toBe("skipped");
    expect(admin.updateUserById).toHaveBeenCalledExactlyOnceWith(account.id, {
      password: "rakerwil2027", app_metadata: { rakerwil_password: "default-2027" },
    });
  });

  it("melewati akun pribadi, berubah, atau tidak sesuai wilayah dan peran", async () => {
    const { db, profile, user, admin } = setup();
    profile.maybeSingle.mockResolvedValueOnce({ data: null });
    expect(await migrateVerifiedRegionalAccount(db, account, true)).toBe("skipped");
    expect(admin.getUserById).not.toHaveBeenCalled();
    expect(await migrateVerifiedRegionalAccount(db, { ...account, authUpdatedAt: "lama" }, true)).toBe("skipped");
    expect(await migrateVerifiedRegionalAccount(db, { ...account, tenantId: "lain" }, true)).toBe("skipped");
    user.app_metadata.rakerwil_password = "custom";
    expect(await migrateVerifiedRegionalAccount(db, account, true)).toBe("skipped");
    expect(admin.updateUserById).not.toHaveBeenCalled();
  });

  it("tidak menganggap galat Auth sebagai pembaruan berhasil", async () => {
    const { db, admin } = setup();
    admin.updateUserById.mockResolvedValueOnce({ error: { code: "unavailable" } });
    expect(await migrateVerifiedRegionalAccount(db, account, true)).toBe("failed");
  });
});
