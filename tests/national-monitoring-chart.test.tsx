import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  NationalMonitoringChart,
  type NationalChartRow,
} from "@/components/admin/national-monitoring-chart";

const row = (over: Partial<NationalChartRow>): NationalChartRow => ({
  id: "t1",
  slug: "jatim",
  nama: "BMH Jawa Timur",
  pesertaTotal: 20,
  pesertaHadirUnik: 15,
  kehadiranPct: 75,
  albumCount: 2,
  albumPhotoSum: 40,
  contributionCount: 5,
  materiCount: 3,
  notulaCount: 4,
  notulaFinalCount: 3,
  completenessScore: 4,
  ...over,
});

const render = (props: Parameters<typeof NationalMonitoringChart>[0]) =>
  renderToStaticMarkup(createElement(NationalMonitoringChart, props));

describe("NationalMonitoringChart", () => {
  it("menampilkan petunjuk dan judul tanpa daerah terpilih", () => {
    const html = render({ rows: [row({})] });
    expect(html).toContain("Monitoring Seluruh Daerah");
    expect(html).toContain("1 daerah");
    expect(html).not.toContain('data-testid="region-detail"');
  });

  it("menampilkan statistik absen, galeri, materi, notula dan tautan detail untuk daerah terpilih", () => {
    const html = render({
      rows: [row({}), row({ id: "t2", slug: "jabar", nama: "BMH Jawa Barat" })],
      defaultSelectedId: "t1",
    });
    expect(html).toContain('data-testid="region-detail"');
    for (const text of ["Absen", "Galeri", "Materi", "Notula", "15/20", "75% hadir", "2 album", "40 foto", "3 materi", "4 notula", "3 final"]) {
      expect(html).toContain(text);
    }
    expect(html).toContain('href="/monitoring-daerah/jatim"');
  });
});
