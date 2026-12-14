import { describe, expect, it } from "vitest";
import { profileStatus, selfProfileSchemaFor } from "@/lib/profile-contact";

const base = { nama: "Budi Santoso", perwakilan_daerah: "Bali", jabatan: "Ketua", no_whatsapp: "081234567890" };

describe("akun daerah tanpa rencana kedatangan & ukuran baju", () => {
  it("skema daerah lolos tanpa dua field itu; Pusat tetap mewajibkannya", () => {
    expect(selfProfileSchemaFor(false).safeParse(base).success).toBe(true);
    expect(selfProfileSchemaFor(true).safeParse({ ...base, rencana_kedatangan: "", ukuran_baju: "" }).success).toBe(false);
  });

  it("kelengkapan daerah menghitung 4 field; Pusat 6", () => {
    const daerah = profileStatus(base, { daerah: true });
    expect(daerah).toMatchObject({ status: "complete", filled: 4, total: 4 });
    expect(profileStatus(base).total).toBe(6);
    expect(profileStatus(base).status).toBe("progress");
  });
});
