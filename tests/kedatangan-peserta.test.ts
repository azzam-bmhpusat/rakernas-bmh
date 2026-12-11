import fs from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { KedatanganList, arrivalColorMap, filterPeserta, type Peserta } from "@/components/rakernas/kedatangan-list";

const PESERTA: Peserta[] = [
  { id: "1", nama: "Muhammad Arif Rahman", perwakilan_daerah: "BMH Kalimantan Tengah", rencana_kedatangan: null, no_whatsapp: "082254838113" },
  { id: "2", nama: "Suprianto", perwakilan_daerah: "BMH Maluku", rencana_kedatangan: null, no_whatsapp: null },
  { id: "3", nama: null, perwakilan_daerah: null, rencana_kedatangan: null, no_whatsapp: null },
];

describe("pencarian nama di /kedatangan-peserta", () => {
  it("menyaring nama sebagian tanpa beda huruf besar/kecil", () => {
    expect(filterPeserta(PESERTA, "  ARIF ").map((p) => p.id)).toEqual(["1"]);
    expect(filterPeserta(PESERTA, "pri").map((p) => p.id)).toEqual(["2"]);
  });

  it("query kosong mengembalikan semua; nama kosong tidak error", () => {
    expect(filterPeserta(PESERTA, "")).toHaveLength(3);
    expect(filterPeserta(PESERTA, "zzz")).toEqual([]);
  });

  it("merender kolom pencarian dan daftar peserta", () => {
    const html = renderToStaticMarkup(createElement(KedatanganList, { peserta: PESERTA.slice(0, 2) }));
    expect(html).toContain('aria-label="Cari nama peserta"');
    expect(html).toContain("Muhammad Arif Rahman");
    expect(html).toContain("Suprianto");
  });
});

describe("label rencana kedatangan", () => {
  const datang = (id: string, iso: string | null): Peserta => ({
    id,
    nama: `Peserta ${id}`,
    perwakilan_daerah: null,
    rencana_kedatangan: iso,
    no_whatsapp: null,
  });
  const list = [
    datang("a", "2026-12-07T01:11:00.000Z"), // Senin 7-12, 08.11 WIB
    datang("b", "2026-12-07T09:00:00.000Z"), // Senin 7-12, 16.00 WIB
    datang("c", "2026-12-08T02:00:00.000Z"), // Selasa 8-12
    datang("d", null),
  ];

  it("tanggal sama -> warna sama, tanggal beda -> warna beda", () => {
    const colors = arrivalColorMap(list);
    expect(colors.size).toBe(2);
    expect(colors.get("2026-12-07")).not.toBe(colors.get("2026-12-08"));
  });

  it("merender label dengan format hari, d-m-yyyy, jam WIB", () => {
    const html = renderToStaticMarkup(createElement(KedatanganList, { peserta: list }));
    expect(html).toContain("Senin, 7-12-2026, 08.11 WIB");
    expect(html).toContain("Selasa, 8-12-2026, 09.00 WIB");
    expect(html).toContain("Belum diisi");
  });
});

describe("info penginapan dan koordinasi transit", () => {
  const page = fs.readFileSync(path.join(__dirname, "../components/rakernas/kedatangan-peserta.tsx"), "utf-8");

  it("memakai kartu Layanan Penginapan dengan kontak koordinasi transit", () => {
    expect(page).toContain("<ProfileLodgingCard>");
    expect(page).toContain("<TransitContact />");
    expect(page).toContain("Koordinasi transit");
    expect(page).toContain('{ nama: "Lukman", phone: "081315591715" }');
  });

  it("tombol Ubah Rencana Kedatangan berada tepat di bawah koordinasi transit", () => {
    expect(page).toMatch(/(?:\{isPusat && <TransitContact \/>\}|<TransitContact \/>)\s*<Link\s+href="\/profile#rencana_kedatangan"/);
    expect(page.match(/Ubah Rencana Kedatangan/g)).toHaveLength(1);
  });
});
