import { describe, expect, it } from "vitest";
import { QR_VERIFY_HISTORY, isVerification, pushVerification, toVerification } from "@/lib/qr-verification";

const at = new Date("2027-01-10T02:30:00.000Z");

describe("toVerification", () => {
  it("membawa identitas lengkap untuk scan berhasil", () => {
    const v = toVerification(
      { status: "ok", nama: "Ahmad", daerah: "Jawa Timur", sesi: "Pembukaan" },
      { jabatan: " Kepala Cabang ", departemen: "", kategori: "daerah", avatarUrl: "https://x/avatar" },
      at,
      "id-1"
    );
    expect(v).toEqual({
      id: "id-1",
      status: "ok",
      at: at.toISOString(),
      nama: "Ahmad",
      daerah: "Jawa Timur",
      sesi: "Pembukaan",
      jabatan: "Kepala Cabang",
      departemen: null,
      kategori: "daerah",
      avatarUrl: "https://x/avatar",
    });
  });

  it("scan ditolak hanya membawa pesan, tanpa identitas", () => {
    const v = toVerification({ status: "error", message: "QR tidak valid" }, null, at, "id-2");
    expect(v).toEqual({ id: "id-2", status: "error", at: at.toISOString(), message: "QR tidak valid" });
  });
});

describe("pushVerification & isVerification", () => {
  it("menaruh scan terbaru di depan, tanpa duplikat, dan dibatasi", () => {
    const items = Array.from({ length: QR_VERIFY_HISTORY + 2 }, (_, i) =>
      toVerification({ status: "error", message: "x" }, null, at, `id-${i}`)
    );
    const list = items.reduce((acc, item) => pushVerification(acc, item), [] as ReturnType<typeof toVerification>[]);
    expect(list).toHaveLength(QR_VERIFY_HISTORY);
    expect(list[0].id).toBe(`id-${QR_VERIFY_HISTORY + 1}`);
    expect(pushVerification(list, list[2])[0].id).toBe(list[2].id);
    expect(pushVerification(list, list[2])).toHaveLength(QR_VERIFY_HISTORY);
  });

  it("menolak payload yang tidak sesuai", () => {
    expect(isVerification({ id: "a", at: "t", status: "ok" })).toBe(true);
    expect(isVerification({ id: "a", at: "t", status: "hacked" })).toBe(false);
    expect(isVerification(null)).toBe(false);
  });
});
