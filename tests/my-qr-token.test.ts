import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  createUserQrToken: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: mocks.getUser } }),
}));
vi.mock("@/lib/absen-token", () => ({ createUserQrToken: mocks.createUserQrToken }));

import { getMyQrToken } from "@/lib/my-qr-token";

describe("token QR absensi pribadi", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.createUserQrToken.mockReturnValue("token-akun");
  });

  it("membuat token untuk setiap akun yang login, apa pun role/kehadirannya", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: "akun-sendiri" } } });

    expect(await getMyQrToken()).toBe("token-akun");
    expect(mocks.createUserQrToken).toHaveBeenCalledExactlyOnceWith("akun-sendiri");
  });

  it("tidak membuat token bila belum login", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });

    expect(await getMyQrToken()).toBeNull();
    expect(mocks.createUserQrToken).not.toHaveBeenCalled();
  });
});
