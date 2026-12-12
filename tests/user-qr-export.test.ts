import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { EMPTY_PROFILE, type UserRow } from "@/lib/user-row";
import {
  buildBulkUserQrFilename,
  buildSingleUserQrFilename,
  buildSingleUserQrPng,
  buildUsersQrPdf,
  buildUsersQrZip,
  sanitizeQrSlug,
} from "@/lib/user-qr-export";

function makeUser(overrides: Partial<UserRow> & { id: string; nama?: string }): UserRow {
  return {
    id: overrides.id,
    email: overrides.email ?? "peserta@bmh.or.id",
    role: overrides.role ?? "peserta",
    tenantId: overrides.tenantId ?? "11111111-1111-4111-8111-111111111111",
    tenantSlug: overrides.tenantSlug ?? "pusat",
    tenantNama: overrides.tenantNama ?? "BMH Pusat",
    profile: {
      ...EMPTY_PROFILE,
      nama: overrides.nama ?? "Ahmad Fauzi",
      perwakilan_daerah: "Jawa Barat",
      ...(overrides.profile ?? {}),
    },
    kamar: overrides.kamar ?? "301",
    banned: overrides.banned ?? false,
    lastSignInAt: null,
    createdAt: "2026-12-01T00:00:00Z",
  };
}

beforeEach(() => {
  vi.stubEnv("ABSEN_TOKEN_SECRET", "test-secret-rakernas-bmh-2027-secure");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("user-qr-export", () => {
  it("membuat slug dan nama file QR tunggal maupun massal yang aman", () => {
    expect(sanitizeQrSlug("H. Ahmad / Jawa Barat!")).toBe("h-ahmad-jawa-barat");
    expect(sanitizeQrSlug("   ")).toBe("user");
    const u = makeUser({ id: "00000000-0000-4000-8000-000000000001", nama: "Dr. Budi Santoso" });
    expect(buildSingleUserQrFilename(u)).toBe("qr-dr-budi-santoso.png");
    expect(buildBulkUserQrFilename({ kind: "all" }, "pdf", new Date("2026-12-12T08:00:00Z"))).toMatch(
      /^qr-user-bmh-semua-2026-12-12\.pdf$/,
    );
  });

  it("menghasilkan PNG valid untuk satu user", async () => {
    const u = makeUser({ id: "00000000-0000-4000-8000-000000000001", nama: "Ahmad" });
    const png = await buildSingleUserQrPng(u);
    expect(png.subarray(0, 4)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    expect(png.byteLength).toBeGreaterThan(500);
  });

  it("menghasilkan PDF A4 multi-halaman untuk semua user dan tetap valid saat kosong", async () => {
    const emptyPdf = await buildUsersQrPdf({ kind: "all" }, []);
    expect(emptyPdf.subarray(0, 5).toString("ascii")).toBe("%PDF-");

    const users = Array.from({ length: 7 }, (_, i) =>
      makeUser({
        id: `00000000-0000-4000-8000-00000000000${i + 1}`,
        nama: `Peserta ${i + 1}`,
      }),
    );
    const pdf = await buildUsersQrPdf({ kind: "all" }, users);
    const ascii = pdf.toString("latin1");
    expect(ascii.startsWith("%PDF-")).toBe(true);
    // 7 kartu -> 2 halaman (6 kartu/halaman)
    expect(ascii).toContain("Halaman 2 dari 2");
  });

  it("menghasilkan arsip ZIP valid dengan nama file unik per user", async () => {
    const users = [
      makeUser({ id: "00000000-0000-4000-8000-000000000001", nama: "Ahmad" }),
      makeUser({ id: "00000000-0000-4000-8000-000000000002", nama: "Ahmad" }),
    ];
    const zip = await buildUsersQrZip(users);
    // Signature Local File Header (PK\x03\x04) & EOCD (PK\x05\x06)
    expect(zip.readUInt32LE(0)).toBe(0x04034b50);
    expect(zip.readUInt32LE(zip.length - 22)).toBe(0x06054b50);
    // Total entries in EOCD offset 8 & 10
    expect(zip.readUInt16LE(zip.length - 14)).toBe(2);
    expect(zip.readUInt16LE(zip.length - 12)).toBe(2);
    expect(zip.toString("utf8")).toContain("001-ahmad.png");
    expect(zip.toString("utf8")).toContain("002-ahmad.png");
  });
});
