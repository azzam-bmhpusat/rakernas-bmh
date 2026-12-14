"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
  LabelList,
} from "recharts";
import {
  Activity,
  ArrowRight,
  BadgeCheck,
  Building2,
  CalendarCheck,
  Clock,
  FileSpreadsheet,
  QrCode,
  ScanLine,
  Search,
  UserPlus,
  Users,
} from "lucide-react";
import { cn } from "cn";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EnterTenantButton } from "@/components/admin/enter-tenant-button";
import { formatWibClock } from "@/lib/display-helpers";

const BRAND = "#095046";
const GREEN = "#39BA87";
const GOLD = "#FEB738";
const MUTED_BAR = "#DDE7E2";

export interface SessionChartItem {
  id: number;
  nama: string;
  hari?: number;
  isActive?: boolean;
}

interface SessionChartData {
  id: number;
  nama: string;
  hari: number;
  isActive: boolean;
  shortLabel: string;
  count: number;
}

function buildBarChartData(
  sessions: SessionChartItem[],
  attendancesCountBySession: Record<number, number>
): SessionChartData[] {
  const orderPerDay = new Map<number, number>();
  return sessions.map((s) => {
    const h = s.hari ?? (s.id <= 3 ? 1 : s.id <= 6 ? 2 : 3);
    const localOrder = (orderPerDay.get(h) ?? 0) + 1;
    orderPerDay.set(h, localOrder);
    const count = attendancesCountBySession[s.id] || 0;

    return {
      id: s.id,
      nama: s.nama,
      hari: h,
      isActive: s.isActive !== false,
      shortLabel: `H${h}-S${localOrder}`,
      count,
    };
  });
}

/* ================= Live WIB Clock ================= */

export function LiveWibClock({ variant = "pill" }: { variant?: "pill" | "inline" | "display" }) {
  const [clock, setClock] = useState<string | null>(null);

  useEffect(() => {
    const update = () => setClock(formatWibClock(new Date()));
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, []);

  const fullText = clock ?? "--:--:-- WIB";
  const bareText = fullText.replace(" WIB", "");

  if (variant === "display") {
    return <span className="tabular-nums">{bareText}</span>;
  }

  if (variant === "inline") {
    return <span className="tabular-nums">{fullText}</span>;
  }

  return (
    <div className="inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-white px-3.5 text-xs font-semibold text-primary shadow-2xs">
      <Clock className="size-3.5 text-brand-green-text" aria-hidden="true" />
      <span className="tabular-nums">{fullText}</span>
    </div>
  );
}

/* ================= Stat Cards (2x2 Mobile, 4-col Desktop) ================= */

interface DashboardStatCardsProps {
  totalGuests: number;
  totalAttendances: number;
  walkInCount: number;
  activeSessionsCount: number;
  sessionsCount: number;
  uniqueDaerahCount?: number;
  activeSessionLabel?: string;
  mode?: "tenant" | "national";
  wilayahCount?: number;
}

export function DashboardStatCards({
  totalGuests,
  totalAttendances,
  walkInCount,
  activeSessionsCount,
  sessionsCount,
  uniqueDaerahCount = 0,
  activeSessionLabel,
  mode = "tenant",
  wilayahCount = 0,
}: DashboardStatCardsProps) {
  const isNational = mode === "national";
  const participationPct =
    totalGuests > 0 ? Math.min(100, Math.round((totalAttendances / totalGuests) * 100)) : 0;
  const walkInPct =
    totalAttendances > 0
      ? ((walkInCount / totalAttendances) * 100).toFixed(1).replace(".", ",")
      : "0";

  return (
    <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4 lg:gap-4">
      {/* Kartu Hero Hijau Solid */}
      <div className="flex flex-col justify-between rounded-2xl bg-primary p-3.5 text-white shadow-sm sm:p-5 transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-sm motion-reduce:transition-none motion-reduce:hover:translate-y-0">
        <p className="text-xs font-medium text-white/85">
          {isNational ? (
            <>
              <span className="sm:hidden">Presensi Nasional</span>
              <span className="hidden sm:inline">Total Presensi Nasional</span>
            </>
          ) : (
            "Total Presensi"
          )}
        </p>

        <div className="mt-2 flex items-baseline gap-2 sm:mt-2.5">
          <span className="font-heading text-2xl font-bold tabular-nums sm:text-[30px]">
            {totalAttendances.toLocaleString("id-ID")}
          </span>
          <span className="font-heading text-sm font-bold text-brand-gold-soft tabular-nums sm:text-base">
            {participationPct}%
          </span>
        </div>

        <div className="mt-2 h-1.5 w-full sm:mt-2.5 overflow-hidden rounded-full bg-white/15">
          <div
            className="h-full rounded-full bg-brand-green transition-[width] duration-300"
            style={{ width: `${participationPct}%` }}
          />
        </div>

        <div className="mt-2 sm:mt-3">
          <span className="hidden w-fit items-center rounded-full bg-brand-gold-soft px-2.5 py-0.5 text-[11px] font-semibold text-brand-green-night sm:inline-flex">
            {isNational
              ? `Partisipasi lintas ${wilayahCount} wilayah`
              : `${participationPct}% dari ${totalGuests} tamu`}
          </span>
          <span className="text-[11px] font-medium text-white/80 sm:hidden">
            {isNational ? `${participationPct}% partisipasi` : `dari ${totalGuests} tamu`}
          </span>
        </div>
      </div>

      {/* Kartu Tamu Terdaftar / Total Peserta */}
      <Card className="gap-0 rounded-2xl border-line bg-white py-0 shadow-2xs transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-sm motion-reduce:transition-none motion-reduce:hover:translate-y-0">
        <CardContent className="flex h-full flex-col justify-between p-3.5 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-ink-muted">
              {isNational ? "Total Peserta" : "Tamu Terdaftar"}
            </p>
            <span className="hidden size-8 shrink-0 items-center justify-center rounded-[10px] bg-green-100/60 text-brand-green-text sm:flex">
              <Users className="size-4" aria-hidden="true" />
            </span>
          </div>

          <p className="mt-1.5 font-heading text-2xl font-bold text-primary tabular-nums sm:text-[30px]">
            {totalGuests.toLocaleString("id-ID")}
          </p>

          <div className="mt-2 sm:mt-3">
            <span className="hidden w-fit items-center rounded-full bg-green-100/60 px-2.5 py-0.5 text-[11px] font-semibold text-brand-green-text sm:inline-flex">
              {isNational
                ? `Terdaftar di ${wilayahCount} wilayah`
                : uniqueDaerahCount > 0
                  ? `Database undangan • ${uniqueDaerahCount} daerah`
                  : "Database undangan"}
            </span>
            <span className="text-[11px] font-medium text-brand-green-text sm:hidden">
              {isNational
                ? `${wilayahCount} wilayah`
                : uniqueDaerahCount > 0
                  ? `${uniqueDaerahCount} daerah`
                  : "Undangan terdaftar"}
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Kartu Tamu Baru (Walk-in) */}
      <Card className="gap-0 rounded-2xl border-line bg-white py-0 shadow-2xs transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-sm motion-reduce:transition-none motion-reduce:hover:translate-y-0">
        <CardContent className="flex h-full flex-col justify-between p-3.5 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-ink-muted">
              <span className="sm:hidden">Tamu Walk-in</span>
              <span className="hidden sm:inline">
                {isNational ? "Tamu Walk-in" : "Tamu Baru (Walk-in)"}
              </span>
            </p>
            <span className="hidden size-8 shrink-0 items-center justify-center rounded-[10px] bg-gold-50 text-brand-gold-text sm:flex">
              <UserPlus className="size-4" aria-hidden="true" />
            </span>
          </div>

          <p className="mt-1.5 font-heading text-2xl font-bold text-primary tabular-nums sm:text-[30px]">
            {walkInCount.toLocaleString("id-ID")}
          </p>

          <div className="mt-2 sm:mt-3">
            <span className="hidden w-fit items-center rounded-full bg-gold-50 px-2.5 py-0.5 text-[11px] font-semibold text-brand-gold-text sm:inline-flex">
              {isNational ? `${walkInPct}% presensi baru` : `${walkInPct}% dari total presensi`}
            </span>
            <span className="text-[11px] font-medium text-brand-gold-text sm:hidden">
              {walkInPct}% presensi
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Kartu Sesi Aktif */}
      <Card className="gap-0 rounded-2xl border-line bg-white py-0 shadow-2xs transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-sm motion-reduce:transition-none motion-reduce:hover:translate-y-0">
        <CardContent className="flex h-full flex-col justify-between p-3.5 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-ink-muted">Sesi Aktif</p>
            <span className="hidden size-8 shrink-0 items-center justify-center rounded-[10px] bg-green-100/60 text-brand-green-text sm:flex">
              <CalendarCheck className="size-4" aria-hidden="true" />
            </span>
          </div>

          <p className="mt-1.5 font-heading text-2xl font-bold text-primary tabular-nums sm:text-[30px]">
            {activeSessionsCount} <span className="text-ink-muted/60">/</span> {sessionsCount}
          </p>

          <div className="mt-2 sm:mt-3">
            <span className="hidden max-w-full items-center truncate rounded-full bg-green-100/60 px-2.5 py-0.5 text-[11px] font-semibold text-brand-green-text sm:inline-flex">
              {isNational
                ? "Lintas wilayah hari ini"
                : activeSessionLabel || `Dari ${sessionsCount} sesi acara`}
            </span>
            <span className="block truncate text-[11px] font-medium text-brand-green-text sm:hidden">
              {isNational ? "Lintas daerah" : activeSessionLabel || `Dari ${sessionsCount} sesi`}
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

/* ================= Bar Chart (with Day Filter & Value Labels) ================= */

interface SessionBarChartProps {
  sessions: SessionChartItem[];
  attendancesCountBySession: Record<number, number>;
}

export function SessionBarChart({
  sessions,
  attendancesCountBySession,
}: SessionBarChartProps) {
  const [selectedDay, setSelectedDay] = useState<number | "all">("all");

  const allChartData = useMemo(
    () => buildBarChartData(sessions, attendancesCountBySession),
    [sessions, attendancesCountBySession]
  );

  const dayOptions = useMemo(() => {
    const days = Array.from(new Set(allChartData.map((d) => d.hari))).sort((a, b) => a - b);
    return days;
  }, [allChartData]);

  const filteredData = useMemo(() => {
    if (selectedDay === "all") return allChartData;
    return allChartData.filter((d) => d.hari === selectedDay);
  }, [allChartData, selectedDay]);

  return (
    <Card className="rounded-2xl border-line bg-white shadow-2xs">
      <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-0.5">
          <CardTitle className="font-heading text-base font-bold text-primary">
            Presensi per Sesi Acara
          </CardTitle>
          <p className="text-xs text-ink-muted">
            {filteredData.length} sesi terjadwal • nilai tampil di atas batang
          </p>
        </div>

        <div
          role="group"
          aria-label="Filter hari grafik presensi"
          className="flex flex-wrap items-center gap-1 self-start rounded-xl border border-line bg-surface p-1 sm:self-auto"
        >
          <button
            type="button"
            onClick={() => setSelectedDay("all")}
            className={cn(
              "cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors",
              selectedDay === "all"
                ? "bg-primary text-white"
                : "text-ink-muted hover:text-primary"
            )}
          >
            Semua
          </button>
          {dayOptions.map((day) => (
            <button
              key={day}
              type="button"
              onClick={() => setSelectedDay(day)}
              className={cn(
                "cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors",
                selectedDay === day
                  ? "bg-primary text-white"
                  : "text-ink-muted hover:text-primary"
              )}
            >
              Hari {day}
            </button>
          ))}
        </div>
      </CardHeader>

      <CardContent className="space-y-3 pt-0">
        <div className="hidden flex-wrap items-center gap-5 text-xs text-ink-muted sm:flex">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-primary" aria-hidden="true" />
            Selesai
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-brand-green" aria-hidden="true" />
            Sedang Berjalan (LIVE)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-[#DDE7E2]" aria-hidden="true" />
            Belum Mulai
          </span>
        </div>

        <div className="rounded-2xl bg-surface p-3 sm:p-4">
          <div className="h-[220px] w-full sm:h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={filteredData}
                margin={{ top: 26, right: 8, left: 8, bottom: 4 }}
              >
                <XAxis
                  dataKey="shortLabel"
                  tick={{ fontSize: 11, fill: "#5B6F68", fontWeight: 600 }}
                  axisLine={false}
                  tickLine={false}
                  interval={0}
                />
                <YAxis hide domain={[0, "dataMax + 2"]} />
                <Tooltip
                  cursor={{ fill: "rgba(57,186,135,0.08)" }}
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload as SessionChartData;
                      return (
                        <div className="space-y-1 rounded-xl border border-line bg-white p-2.5 text-xs shadow-md">
                          <p className="font-bold text-primary">
                            {`Hari ${data.hari}: ${data.nama}`}
                          </p>
                          <p className="text-ink-muted">
                            Status:{" "}
                            <span className="font-semibold text-primary">
                              {data.isActive
                                ? "Sedang Berjalan"
                                : data.count > 0
                                  ? "Selesai"
                                  : "Belum Mulai"}
                            </span>
                          </p>
                          <p className="text-ink-muted">
                            Total Hadir:{" "}
                            <strong className="font-mono text-brand-green-text">
                              {data.count} Tamu
                            </strong>
                          </p>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Bar
                  dataKey="count"
                  maxBarSize={44}
                  minPointSize={10}
                  radius={[999, 999, 999, 999]}
                >
                  <LabelList
                    dataKey="count"
                    position="top"
                    offset={8}
                    style={{
                      fill: "#095046",
                      fontSize: 11,
                      fontWeight: 700,
                    }}
                  />
                  {filteredData.map((entry) => {
                    const color =
                      entry.count === 0
                        ? MUTED_BAR
                        : entry.isActive
                          ? GREEN
                          : BRAND;
                    return <Cell key={`cell-${entry.id}`} fill={color} />;
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

/* ================= Active Session Hero Card (Unified, No Fake Pause/Stop) ================= */

interface ActiveSessionCardProps {
  activeSession: { id: number; nama: string; hari: number } | null;
  activeSessionCount: number;
  totalGuests: number;
}

export function ActiveSessionCard({
  activeSession,
  activeSessionCount,
  totalGuests,
}: ActiveSessionCardProps) {
  const pct =
    totalGuests > 0 ? Math.min(100, Math.round((activeSessionCount / totalGuests) * 100)) : 0;

  return (
    <div className="flex flex-col gap-3.5 rounded-2xl bg-brand-green-night p-5 text-white shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold tracking-wide uppercase",
            activeSession
              ? "bg-primary text-brand-green"
              : "bg-white/10 text-white/75"
          )}
        >
          <span
            className={cn(
              "size-1.5 rounded-full",
              activeSession ? "bg-brand-green" : "bg-white/50"
            )}
            aria-hidden="true"
          />
          {activeSession ? "Sedang Berlangsung" : "Tidak Ada Sesi Aktif"}
        </span>

        {activeSession && (
          <span className="text-xs font-medium text-[#A9CFC2] sm:hidden">
            <span className="font-semibold text-brand-gold-soft">
              <LiveWibClock variant="inline" />
            </span>
          </span>
        )}
        {activeSession && (
          <span className="hidden text-xs font-medium text-[#A9CFC2] sm:inline">
            Hari {activeSession.hari}
          </span>
        )}
      </div>

      <div>
        <h2 className="font-heading text-lg leading-snug font-bold text-white sm:text-xl">
          {activeSession ? activeSession.nama : "Belum Ada Sesi Berjalan"}
        </h2>
        {!activeSession && (
          <p className="mt-1 text-xs text-[#A9CFC2]">
            Aktifkan sesi pada menu Kelola Sesi Acara untuk mulai mencatat presensi.
          </p>
        )}
      </div>

      <div className="hidden rounded-xl bg-primary/90 px-4 py-3 sm:block">
        <p className="text-[11px] font-medium text-[#A9CFC2]">Waktu Server (WIB)</p>
        <p className="mt-1 font-heading text-2xl font-bold tracking-tight text-brand-gold-soft tabular-nums">
          <LiveWibClock variant="display" />
        </p>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="text-[#D5F5E6] tabular-nums">
            {activeSessionCount} / {totalGuests} hadir
          </span>
          <span className="font-bold text-brand-gold-soft tabular-nums">{pct}%</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-primary">
          <div
            className="h-full rounded-full bg-brand-green transition-[width] duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      <Link
        href="/kelola-sesi-acara"
        className="flex h-10 items-center justify-center gap-2 rounded-xl bg-brand-gold-soft px-4 text-xs font-bold text-brand-green-night transition-colors hover:bg-brand-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold sm:text-sm"
      >
        <span>Kelola Sesi Acara</span>
        <ArrowRight className="size-4" aria-hidden="true" />
      </Link>
    </div>
  );
}

/* ================= Composition Gauge (Two-Tone Donut) ================= */

interface CompositionGaugeProps {
  registeredCount: number;
  walkInCount: number;
}

export function CompositionGauge({
  registeredCount,
  walkInCount,
}: CompositionGaugeProps) {
  const total = registeredCount + walkInCount;
  const pct = total > 0 ? Math.round((registeredCount / total) * 100) : 0;

  const r = 60;
  const c = 2 * Math.PI * r;
  const dash = (pct / 100) * c;

  return (
    <Card className="rounded-2xl border-line bg-white shadow-2xs">
      <CardHeader className="pb-2">
        <CardTitle className="font-heading text-base font-bold text-primary">
          Komposisi Presensi
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col items-center gap-4 pt-1">
        <div className="relative h-[156px] w-[156px]">
          <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90">
            <circle
              cx="80"
              cy="80"
              r={r}
              fill="none"
              stroke={total > 0 ? GOLD : MUTED_BAR}
              strokeWidth="15"
            />
            {total > 0 && (
              <circle
                cx="80"
                cy="80"
                r={r}
                fill="none"
                stroke={BRAND}
                strokeWidth="15"
                strokeLinecap="butt"
                strokeDasharray={`${dash} ${c - dash}`}
              />
            )}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-heading text-2xl font-bold text-primary tabular-nums">
              {pct}%
            </span>
            <span className="text-[11px] text-ink-muted">Terdaftar</span>
          </div>
        </div>

        <div className="flex w-full items-center justify-between border-t border-line pt-3 text-xs">
          <span className="flex items-center gap-1.5 text-ink-muted">
            <span className="size-2 rounded-full bg-primary" aria-hidden="true" />
            Terdaftar
            <strong className="text-primary tabular-nums">{registeredCount}</strong>
          </span>
          <span className="flex items-center gap-1.5 text-ink-muted">
            <span className="size-2 rounded-full bg-brand-gold" aria-hidden="true" />
            Walk-in
            <strong className="text-brand-gold-text tabular-nums">{walkInCount}</strong>
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

/* ================= Recent Attendances Card (with Client Filter Tabs) ================= */

export interface RecentAttendanceItem {
  id: string;
  nama: string;
  perwakilan_daerah: string;
  sessionName: string;
  is_walk_in: boolean;
  wibTime: string;
  shortTime: string;
}

export function RecentAttendancesCard({ items }: { items: RecentAttendanceItem[] }) {
  const [filter, setFilter] = useState<"all" | "registered" | "walkin">("all");

  const visibleItems = useMemo(() => {
    const filtered =
      filter === "registered"
        ? items.filter((i) => !i.is_walk_in)
        : filter === "walkin"
          ? items.filter((i) => i.is_walk_in)
          : items;
    return filtered.slice(0, 5);
  }, [items, filter]);

  return (
    <Card className="rounded-2xl border-line bg-white shadow-2xs">
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
        <CardTitle className="flex items-center gap-2 font-heading text-base font-bold text-primary">
          <Activity className="size-4 text-brand-green-text" aria-hidden="true" />
          Presensi Terkini
        </CardTitle>

        <div className="flex items-center gap-2.5">
          <div
            role="group"
            aria-label="Filter tipe tamu presensi terkini"
            className="hidden items-center gap-0.5 rounded-lg border border-line bg-surface p-0.5 sm:flex"
          >
            {(
              [
                ["all", "Semua"],
                ["registered", "Terdaftar"],
                ["walkin", "Walk-in"],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setFilter(val)}
                className={cn(
                  "cursor-pointer rounded-md px-2 py-1 text-[11px] font-semibold transition-colors",
                  filter === val
                    ? "bg-primary text-white"
                    : "text-ink-muted hover:text-primary"
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <Link
            href="/rekap-kehadiran"
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary transition-colors hover:text-brand-green-text"
          >
            Lihat Semua
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </CardHeader>

      <CardContent className="pt-0">
        {visibleItems.length === 0 ? (
          <div className="py-8 text-center text-xs text-ink-muted">
            <Clock className="mx-auto mb-2 size-7 text-ink-muted/40" aria-hidden="true" />
            Belum ada aktivitas presensi pada filter ini.
          </div>
        ) : (
          <div className="divide-y divide-line/60">
            {visibleItems.map((item) => {
              const initials = item.nama
                .split(" ")
                .filter(Boolean)
                .slice(0, 2)
                .map((w) => w[0])
                .join("")
                .toUpperCase();

              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 py-3 text-xs"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={cn(
                        "flex size-9 shrink-0 items-center justify-center rounded-full font-heading text-xs font-bold",
                        item.is_walk_in
                          ? "bg-gold-100 text-brand-gold-text"
                          : "bg-green-100 text-primary"
                      )}
                    >
                      {initials}
                    </span>
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-semibold text-primary">
                          {item.nama}
                        </span>
                        <Badge
                          className={cn(
                            "hidden text-[10px] font-semibold sm:inline-flex",
                            item.is_walk_in
                              ? "border-gold-300 bg-gold-100 text-brand-gold-text"
                              : "border-brand-green/30 bg-green-100 text-brand-green-deep"
                          )}
                        >
                          {item.is_walk_in ? "Tamu Baru" : "Terdaftar"}
                        </Badge>
                      </div>
                      <p className="truncate text-[11px] text-ink-muted">
                        {item.perwakilan_daerah} &bull; {item.sessionName}
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0 text-right font-mono text-[11px] text-ink-muted tabular-nums">
                    <span className="hidden sm:inline">{item.wibTime}</span>
                    <span className="sm:hidden">{item.shortTime}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/* ================= Quick Access Hari-H ================= */

export function QuickAccessCard({ isSuperAdmin }: { isSuperAdmin: boolean }) {
  const links = [
    isSuperAdmin
      ? { label: "Cetak QR Absen", href: "/admin/qr", icon: QrCode, external: false }
      : { label: "Scan QR Absensi", href: "/scan-absen", icon: ScanLine, external: false },
    { label: "Verifikasi QR Code", href: "/admin/verifikasi-qr", icon: BadgeCheck, external: true },
    { label: "Rekap & Ekspor XLSX", href: "/rekap-kehadiran", icon: FileSpreadsheet, external: false },
  ];

  return (
    <Card className="rounded-2xl border-line bg-white shadow-2xs">
      <CardHeader className="pb-3">
        <CardTitle className="font-heading text-base font-bold text-primary">
          Akses Cepat Hari-H
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 pt-0">
        {links.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            target={item.external ? "_blank" : undefined}
            rel={item.external ? "noopener noreferrer" : undefined}
            className="flex items-center justify-between gap-2 rounded-xl bg-surface px-3.5 py-2.5 text-xs font-semibold text-primary transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="flex items-center gap-2.5">
              <item.icon className="size-4 text-brand-green-text" aria-hidden="true" />
              <span>{item.label}</span>
            </span>
            <ArrowRight className="size-3.5 text-ink-muted" aria-hidden="true" />
          </Link>
        ))}
      </CardContent>
    </Card>
  );
}

/* ================= National Region Stats Card (Dashboard Nasional) ================= */

export interface NationalRegionStatRow {
  id: string;
  slug: string;
  nama: string;
  isPusat: boolean;
  isActive: boolean;
  guests: number;
  sessionsActive: number;
  sessionsTotal: number;
  attendances: number;
  lastAtLabel: string;
}

export function NationalRegionStatsCard({ rows }: { rows: NationalRegionStatRow[] }) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => r.nama.toLowerCase().includes(q) || r.slug.toLowerCase().includes(q));
  }, [rows, query]);

  return (
    <div className="space-y-3">
      {/* Mobile Subheader */}
      <div className="flex items-center justify-between gap-2 md:hidden">
        <h2 className="font-heading text-base font-bold text-primary">Statistik Per Wilayah</h2>
        <Link
          href="/rekap-kehadiran"
          className="inline-flex items-center gap-1 text-xs font-semibold text-brand-green-text hover:text-primary"
        >
          Rekap Gabungan
          <ArrowRight className="size-3" aria-hidden="true" />
        </Link>
      </div>

      {/* Mobile Search */}
      <div className="relative md:hidden">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari wilayah..."
          aria-label="Cari wilayah"
          className="h-10 rounded-xl border-line bg-white pl-9 text-sm"
        />
      </div>

      {/* Mobile Cards */}
      <div className="space-y-2.5 md:hidden">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-line bg-white p-6 text-center text-xs text-ink-muted">
            Wilayah tidak ditemukan.
          </div>
        ) : (
          filtered.map((r) => {
            const pct = r.guests > 0 ? Math.min(100, Math.round((r.attendances / r.guests) * 100)) : 0;
            return (
              <div key={r.id} className="space-y-2.5 rounded-2xl border border-line bg-white p-4 shadow-2xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className="truncate font-heading text-sm font-bold text-primary">
                      {r.nama}
                    </span>
                    {r.isPusat && (
                      <Badge className="shrink-0 border-brand-gold/40 bg-gold-100 text-[10px] font-semibold text-brand-gold-text">
                        Pusat
                      </Badge>
                    )}
                    {!r.isActive && (
                      <Badge variant="outline" className="shrink-0 border-red-200 bg-red-50 text-[10px] text-danger">
                        Nonaktif
                      </Badge>
                    )}
                  </div>
                  <EnterTenantButton slug={r.slug} nama={r.nama} label="Masuk" />
                </div>

                <div className="flex items-center justify-between text-xs text-ink-muted tabular-nums">
                  <span>Peserta: {r.guests}</span>
                  <span>
                    Sesi: {r.sessionsActive}/{r.sessionsTotal}
                  </span>
                  <span className="font-bold text-primary">
                    {r.attendances} ({pct}%)
                  </span>
                </div>

                <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface">
                  <div
                    className="h-full rounded-full bg-brand-green transition-[width] duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Desktop Card + Table */}
      <Card className="hidden overflow-hidden rounded-2xl border-line bg-white shadow-2xs md:block">
        <CardHeader className="flex flex-row items-center justify-between gap-3 border-b border-line pb-3.5">
          <CardTitle className="flex items-center gap-2 font-heading text-base font-bold text-primary">
            <Building2 className="size-4 text-brand-green-text" aria-hidden="true" />
            Statistik Per Wilayah
          </CardTitle>
          <div className="flex items-center gap-3">
            <div className="relative w-48 lg:w-56">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari wilayah..."
                aria-label="Cari wilayah"
                className="h-9 rounded-xl border-line bg-surface pl-8 text-xs"
              />
            </div>
            <Link
              href="/rekap-kehadiran"
              className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-primary transition-colors hover:text-brand-green-text"
            >
              Rekap Gabungan
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader className="bg-surface">
              <TableRow className="border-line hover:bg-surface">
                <TableHead className="text-xs font-bold text-ink-muted">Wilayah</TableHead>
                <TableHead className="text-xs font-bold text-ink-muted">Peserta</TableHead>
                <TableHead className="text-xs font-bold text-ink-muted">Sesi</TableHead>
                <TableHead className="text-xs font-bold text-ink-muted">Absensi</TableHead>
                <TableHead className="text-xs font-bold text-ink-muted">Aktivitas</TableHead>
                <TableHead className="text-right text-xs font-bold text-ink-muted">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-xs text-ink-muted">
                    Wilayah tidak ditemukan.
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((t) => {
                  const pct =
                    t.guests > 0 ? Math.min(100, Math.round((t.attendances / t.guests) * 100)) : 0;
                  return (
                    <TableRow key={t.id} className="border-line hover:bg-surface/60">
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-primary">{t.nama}</span>
                          {t.isPusat && (
                            <Badge className="border-brand-gold/40 bg-gold-100 text-[10px] font-semibold text-brand-gold-text">
                              Pusat
                            </Badge>
                          )}
                          {!t.isActive && (
                            <Badge variant="outline" className="border-red-200 bg-red-50 text-[10px] text-danger">
                              Nonaktif
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs font-medium text-ink tabular-nums">
                        {t.guests}
                      </TableCell>
                      <TableCell className="text-xs tabular-nums">
                        <span className="font-semibold text-primary">{t.sessionsActive}</span>
                        <span className="text-ink-muted">/{t.sessionsTotal}</span>
                      </TableCell>
                      <TableCell className="min-w-[130px]">
                        <div className="space-y-1">
                          <span className="text-xs font-bold text-primary tabular-nums">
                            {t.attendances} ({pct}%)
                          </span>
                          <div className="h-1.5 w-24 overflow-hidden rounded-full bg-surface">
                            <div
                              className="h-full rounded-full bg-brand-green"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-[11px] text-ink-muted">
                        {t.lastAtLabel}
                      </TableCell>
                      <TableCell className="text-right">
                        <EnterTenantButton slug={t.slug} nama={t.nama} label="Masuk" />
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
