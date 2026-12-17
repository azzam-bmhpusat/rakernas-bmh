import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AppSidebar } from "@/components/admin/app-sidebar";
import { BentoTile } from "@/components/admin/bento-card";
import { SidebarProvider } from "@/components/ui/sidebar";
import { dashboardMenu, type BentoSize } from "@/lib/dashboard-menu";

vi.mock("next/navigation", () => ({ usePathname: () => "/dashboard" }));
vi.mock("@/app/admin/actions", () => ({ logoutAdmin: vi.fn() }));

const roles = [
  { name: "Super Admin", isSuperAdmin: true, tenantSlug: null },
  { name: "Admin Daerah", isSuperAdmin: false, tenantSlug: "surabaya" },
];

const sidebarHrefs = (props: { isSuperAdmin: boolean; activeTenantSlug: string | null }) => {
  const html = renderToStaticMarkup(createElement(SidebarProvider, null, createElement(AppSidebar, props)));
  const hrefs = [...html.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map(([, href]) => href);
  return [...new Set(hrefs)].filter((href) => href !== "/dashboard").sort();
};

/** Sel yang dipakai tiap ukuran pada grid 2 dan 4 kolom. */
const CELLS: Record<BentoSize, { two: number; four: number }> = {
  small: { two: 1, four: 1 },
  wide: { two: 2, four: 2 },
  large: { two: 2, four: 4 },
};

describe.each(roles)("Bento dashboard: $name", ({ isSuperAdmin, tenantSlug }) => {
  const items = dashboardMenu({ isSuperAdmin, tenantSlug });

  it("punya tepat satu kotak untuk setiap menu sidebar", () => {
    expect(items.map((i) => i.href).sort()).toEqual(
      sidebarHrefs({ isSuperAdmin, activeTenantSlug: tenantSlug }),
    );
  });

  it("mengisi grid 2 dan 4 kolom tanpa celah", () => {
    for (const [columns, key] of [[2, "two"], [4, "four"]] as const) {
      // Simulasi penempatan CSS grid: isi sel kosong pertama, urut DOM.
      const filled: boolean[][] = [];
      const free = (r: number, c: number) => !filled[r]?.[c];
      let row = 0;
      let col = 0;
      for (const item of items) {
        const width = Math.min(CELLS[item.size][key], item.size === "large" ? 2 : columns);
        const height = CELLS[item.size][key] / width;
        const fits = () =>
          col + width <= columns && Array.from({ length: width }, (_, i) => free(row, col + i)).every(Boolean);
        while (!fits()) {
          col += 1;
          if (col >= columns) [col, row] = [0, row + 1];
        }
        for (let r = row; r < row + height; r++) {
          filled[r] ??= [];
          for (let c = col; c < col + width; c++) filled[r][c] = true;
        }
      }
      for (const cells of filled) {
        expect(Array.from({ length: columns }, (_, c) => Boolean(cells[c]))).not.toContain(false);
      }
    }
  });
});

describe("BentoTile", () => {
  const [item] = dashboardMenu({ isSuperAdmin: false, tenantSlug: "surabaya" });

  it("query gagal hanya mengubah kotaknya sendiri menjadi status error, link tetap ada", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const html = renderToStaticMarkup(
      await BentoTile({ item, load: () => Promise.reject(new Error("boom")) }),
    );
    expect(html).toContain("Gagal memuat data");
    expect(html).toContain(`href="${item.href}"`);
    expect(html).not.toContain("boom");
    vi.restoreAllMocks();
  });

  it("menampilkan angka utama dan keterangan", async () => {
    const html = renderToStaticMarkup(
      await BentoTile({ item, load: async () => ({ value: 1234, caption: "presensi" }) }),
    );
    expect(html).toContain("1.234");
    expect(html).toContain("presensi");
  });
});
