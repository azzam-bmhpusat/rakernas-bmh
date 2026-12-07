import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { JamRamaiChart } from "@/components/rakernas/jam-ramai-chart";

describe("skeleton chart jam ramai di drawer Jelajah Sekitar Blok M", () => {
  // Render statis = keadaan awal (data belum datang; useEffect tidak dijalankan).
  const html = renderToStaticMarkup(createElement(JamRamaiChart, { tempat: "Blok M Plaza" }));

  it("menampilkan skeleton di wadah yang sama dengan chart, bukan teks satu baris", () => {
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('class="rounded-xl border border-line p-3"');
    expect(html).toContain('<span class="sr-only">Memuat jam ramai…</span>');
    expect(html).not.toContain("<p");
  });

  it("memuat 7 tab hari, 22 batang jam, dan 8 label jam sebagai placeholder", () => {
    expect(html.match(/data-slot="skeleton"/g)).toHaveLength(7 + 22 + 8);
    expect(html.match(/data-bar=""/g)).toHaveLength(22);
    expect(html).toContain("flex h-28 items-end gap-[3px]");
  });
});
