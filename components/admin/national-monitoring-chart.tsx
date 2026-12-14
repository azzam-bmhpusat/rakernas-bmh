"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowRight, BookOpen, CalendarCheck, Images, NotebookPen, X } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export interface NationalChartRow {
  id: string;
  slug: string;
  nama: string;
  pesertaTotal: number;
  pesertaHadirUnik: number;
  kehadiranPct: number;
  albumCount: number;
  albumPhotoSum: number;
  contributionCount: number;
  materiCount: number;
  notulaCount: number;
  notulaFinalCount: number;
  completenessScore: number;
}

const ROW_HEIGHT = 28;

function barColor(score: number) {
  if (score >= 4) return "#095046";
  if (score >= 1) return "#39BA87";
  return "#DDE7E2";
}

function RegionStats({ row }: { row: NationalChartRow }) {
  const items = [
    {
      icon: CalendarCheck,
      label: "Absen",
      value: `${row.pesertaHadirUnik}/${row.pesertaTotal}`,
      hint: `${row.kehadiranPct}% hadir`,
    },
    {
      icon: Images,
      label: "Galeri",
      value: `${row.albumCount} album`,
      hint: `${row.albumPhotoSum} foto • ${row.contributionCount} kontribusi`,
    },
    {
      icon: BookOpen,
      label: "Materi",
      value: `${row.materiCount} materi`,
      hint: row.materiCount === 0 ? "Belum ada" : "Presentasi diunggah",
    },
    {
      icon: NotebookPen,
      label: "Notula",
      value: `${row.notulaCount} notula`,
      hint: `${row.notulaFinalCount} final • ${row.notulaCount - row.notulaFinalCount} draf`,
    },
  ];
  return (
    <dl className="grid grid-cols-2 gap-2">
      {items.map(({ icon: Icon, label, value, hint }) => (
        <div key={label} className="rounded-xl border border-line bg-white p-2.5">
          <dt className="flex items-center gap-1.5 text-[11px] font-semibold text-ink-muted">
            <Icon className="size-3.5 text-brand-green-text" aria-hidden="true" />
            {label}
          </dt>
          <dd className="mt-1 text-sm font-bold text-primary tabular-nums">{value}</dd>
          <dd className="text-[11px] text-ink-muted">{hint}</dd>
        </div>
      ))}
    </dl>
  );
}

export function NationalMonitoringChart({
  rows,
  defaultSelectedId = null,
}: {
  rows: NationalChartRow[];
  defaultSelectedId?: string | null;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(defaultSelectedId);

  const data = useMemo(
    () =>
      [...rows].sort(
        (a, b) => b.kehadiranPct - a.kehadiranPct || a.nama.localeCompare(b.nama, "id")
      ),
    [rows]
  );
  const selected = data.find((r) => r.id === selectedId) ?? null;

  return (
    <Card className="rounded-2xl border-line bg-white shadow-2xs">
      <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-0.5">
          <CardTitle className="font-heading text-base font-bold text-primary">
            Monitoring Seluruh Daerah
          </CardTitle>
          <p className="text-xs text-ink-muted">
            {data.length} daerah • batang = persentase kehadiran • arahkan atau klik untuk rincian
          </p>
        </div>
        <Select
          value={selectedId ?? ""}
          onValueChange={(v) => setSelectedId(v || null)}
        >
          <SelectTrigger className="h-10 min-w-[190px] rounded-xl border-line bg-white text-xs font-medium">
            <SelectValue placeholder="Pilih daerah">
              {(value: string | null) => data.find((r) => r.id === value)?.nama ?? "Pilih daerah"}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {data.map((r) => (
              <SelectItem key={r.id} value={r.id}>
                {r.nama}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </CardHeader>

      <CardContent className="space-y-3 pt-0">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-ink-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-[#095046]" aria-hidden="true" />
            Lengkap 4/4
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-[#39BA87]" aria-hidden="true" />
            Sebagian 1–3/4
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-[#DDE7E2]" aria-hidden="true" />
            Belum mulai
          </span>
        </div>

        <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div className="max-h-[360px] overflow-y-auto rounded-2xl bg-surface p-3">
            <div style={{ height: Math.max(data.length, 1) * ROW_HEIGHT + 16 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data}
                  layout="vertical"
                  margin={{ top: 4, right: 36, left: 0, bottom: 4 }}
                  barCategoryGap={4}
                >
                  <XAxis type="number" hide domain={[0, 100]} />
                  <YAxis
                    type="category"
                    dataKey="nama"
                    width={96}
                    tickFormatter={(v: string) => v.replace(/^BMH\s+/, "")}
                    interval={0}
                    tick={{ fontSize: 11, fill: "#5B6F68", fontWeight: 600 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(57,186,135,0.08)" }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const row = payload[0].payload as NationalChartRow;
                      return (
                        <div className="w-64 space-y-2 rounded-xl border border-line bg-white p-2.5 shadow-md">
                          <p className="text-xs font-bold text-primary">{row.nama}</p>
                          <RegionStats row={row} />
                        </div>
                      );
                    }}
                  />
                  <Bar
                    dataKey="kehadiranPct"
                    radius={[0, 6, 6, 0]}
                    minPointSize={3}
                    cursor="pointer"
                    label={{
                      position: "right",
                      fontSize: 11,
                      fill: "#095046",
                      formatter: (v: unknown) => `${v}%`,
                    }}
                    onClick={(item) =>
                      setSelectedId((prev) => {
                        const id = (item as unknown as NationalChartRow).id;
                        return prev === id ? null : id;
                      })
                    }
                  >
                    {data.map((r) => (
                      <Cell
                        key={r.id}
                        fill={barColor(r.completenessScore)}
                        opacity={selectedId && selectedId !== r.id ? 0.45 : 1}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div
            aria-live="polite"
            className="rounded-2xl border border-line bg-surface p-3"
          >
            {selected ? (
              <div className="space-y-2.5" data-testid="region-detail">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-bold text-primary">{selected.nama}</p>
                  <button
                    type="button"
                    aria-label="Tutup rincian daerah"
                    onClick={() => setSelectedId(null)}
                    className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-ink-muted hover:bg-white hover:text-primary"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </div>
                <RegionStats row={selected} />
                <Link
                  href={`/monitoring-daerah/${selected.slug}`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-green-text hover:underline"
                >
                  Lihat detail daerah
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              </div>
            ) : (
              <p className="py-6 text-center text-xs text-ink-muted">
                Klik batang atau pilih daerah untuk melihat statistik absen, galeri, materi, dan notula.
              </p>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
