import { createHmac } from "node:crypto";
import { beforeAll, describe, expect, it, vi } from "vitest";
import QRCode from "qrcode";

vi.mock("server-only", () => ({}));

const SECRET = "test-secret-yang-cukup-panjang";
const ID = "3f2b8c1e-9a4d-4e6f-8b2a-1c3d5e7f9a0b";

let createUserQrToken: (id: string) => string;
let verifyUserQrToken: (raw: string | null | undefined) => string | null;

beforeAll(async () => {
  process.env.ABSEN_TOKEN_SECRET = SECRET;
  ({ createUserQrToken, verifyUserQrToken } = await import("@/lib/absen-token"));
});

describe("QR absensi pribadi", () => {
  it("token baru terverifikasi kembali ke id profil", () => {
    const token = createUserQrToken(ID);
    expect(token).toMatch(/^BMH:[0-9A-F-]{36}\.[0-9A-F]{32}$/);
    expect(verifyUserQrToken(token)).toBe(ID);
    expect(verifyUserQrToken(token.toLowerCase())).toBe(ID);
    expect(verifyUserQrToken(`  ${token}\n`)).toBe(ID);
  });

  it("QR yang dihasilkan kecil (alfanumerik, maks versi 4 pada ECC M)", () => {
    const qr = QRCode.create(createUserQrToken(ID), { errorCorrectionLevel: "M" });
    expect(qr.version).toBeLessThanOrEqual(4);
  });

  it("token format lama tetap diterima", () => {
    const sig = createHmac("sha256", SECRET).update(`user-qr:${ID}`).digest("base64url");
    expect(verifyUserQrToken(`bmh:${ID}.${sig}`)).toBe(ID);
  });

  it("menolak tanda tangan salah atau id lain", () => {
    const token = createUserQrToken(ID);
    const tampered = token.slice(0, -1) + (token.endsWith("A") ? "B" : "A");
    expect(verifyUserQrToken(tampered)).toBeNull();
    const otherId = "00000000-0000-4000-8000-000000000000";
    expect(verifyUserQrToken(token.replace(ID.toUpperCase(), otherId.toUpperCase()))).toBeNull();
    expect(verifyUserQrToken("https://contoh.com")).toBeNull();
    expect(verifyUserQrToken("")).toBeNull();
  });
});
