"use client";

import { AdminPage } from "@/components/motion/admin-motion";
import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { cn } from "cn";
import {
  Activity,
  ArrowUpRight,
  BookOpen,
  Building2,
  CalendarDays,
  Camera,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  Images,
  MapPin,
  Mic,
  NotebookPen,
  Presentation,
  Search,
  Sparkles,
  UserCheck,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EnterTenantButton } from "@/components/admin/enter-tenant-button";
import { formatToWibDateTime } from "@/lib/csv";
import type {
  MonitoringGalleryContributionItem,
  MonitoringNotulaItem,
  NationalMonitoringOverview,
  RegionMonitoringRow,
} from "@/lib/monitoring-daerah";

type MonitoringTab = "ringkasan" | "galeri" | "materi" | "notula";
type CompletenessFilter = "all" | "complete" | "partial" | "empty";

const COMPLETENESS_LABELS: Record<string, string> = {
  all: "Semua Kelengkapan",
  complete: "Lengkap (4/4 Pilar)",
  partial: "Sebagian (1–3/4)",
  empty: "Belum Mulai (0/4)",
};

const SORT_LABELS: Record<string, string> = {
  input_asc: "Urut: Input Pertama",
  nama: "Urut: Nama Daerah (A–Z)",
  kehadiran_desc: "Urut: Kehadiran Tertinggi",
  kehadiran_asc: "Urut: Kehadiran Terendah",
  kelengkapan_desc: "Urut: Kelengkapan Tertinggi",
  aktivitas_desc: "Urut: Aktivitas Terbaru",
};
type SortOption =
  | "input_asc"
  | "nama"
  | "kehadiran_desc"
  | "kehadiran_asc"
  | "kelengkapan_desc"
  | "aktivitas_desc";

/** Pusat dulu, lalu daerah yang pertama diinput (created_at terlama) di atas. */
function compareByInputOrder(a: RegionMonitoringRow, b: RegionMonitoringRow): number {
  const ta = a.createdAt ? Date.parse(a.createdAt) : Number.POSITIVE_INFINITY;
  const tb = b.createdAt ? Date.parse(b.createdAt) : Number.POSITIVE_INFINITY;
  return (
    Number(b.isPusat) - Number(a.isPusat) ||
    (ta === tb ? 0 : ta < tb ? -1 : 1) ||
    a.nama.localeCompare(b.nama, "id")
  );
}

function formatShortWib(iso: string | null): string {
  if (!iso) return "Belum ada";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Belum ada";
  return formatToWibDateTime(iso);
}

function CompletenessBadge({ score }: { score: number }) {
  const cls =
    score === 4
      ? "border-brand-green/35 bg-green-100 text-brand-green-deep"
      : score >= 1
        ? "border-brand-gold/45 bg-gold-50 text-brand-gold-text"
        : "border-line bg-surface text-ink-muted";
  return (
    <Badge variant="outline" className={cn("font-mono text-[11px] font-bold tabular-nums", cls)}>
      {score}/4
    </Badge>
  );
}

function PilarDots({ row }: { row: RegionMonitoringRow }) {
  const items = [
    { key: "absensi", label: "Absensi", ok: row.completenessFlags.absensi },
    { key: "galeri", label: "Galeri", ok: row.completenessFlags.galeri },
    { key: "materi", label: "Materi", ok: row.completenessFlags.materi },
    { key: "notula", label: "Notula", ok: row.completenessFlags.notula },
  ];
  return (
    <div className="flex flex-wrap items-center gap-1" aria-label={`Kelengkapan ${row.completenessScore} dari 4 pilar`}>
      {items.map((item) => (
        <span
          key={item.key}
          title={`${item.label}: ${item.ok ? "Sudah ada" : "Belum ada"}`}
          className={cn(
            "inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-medium",
            item.ok
              ? "bg-green-100/70 text-brand-green-deep"
              : "bg-surface text-ink-muted"
          )}
        >
          <span
            className={cn("size-1.5 rounded-full", item.ok ? "bg-brand-green" : "bg-line")}
            aria-hidden="true"
          />
          {item.label}
        </span>
      ))}
    </div>
  );
}

export function MonitoringDaerahBoard({
  overview,
}: {
  overview: NationalMonitoringOverview;
}) {
  const [includePusat, setIncludePusat] = useState(false);
  const [activeTab, setActiveTab] = useState<MonitoringTab>("ringkasan");

  // Filter tab Ringkasan
  const [query, setQuery] = useState("");
  const [completenessFilter, setCompletenessFilter] = useState<CompletenessFilter>("all");
  const [sortBy, setSortBy] = useState<SortOption>("input_asc");

  // Filter tab Galeri
  const [galeriTenant, setGaleriTenant] = useState<string>("all");
  const [galeriSearch, setGaleriSearch] = useState("");
  const [galeriKind, setGaleriKind] = useState<"album" | "kontribusi">("album");
  const [lightboxPhoto, setLightboxPhoto] = useState<MonitoringGalleryContributionItem | null>(
    null
  );

  // Filter tab Materi
  const [materiTenant, setMateriTenant] = useState<string>("all");
  const [materiFormat, setMateriFormat] = useState<"all" | "PDF" | "PPT" | "LINK">("all");
  const [materiSearch, setMateriSearch] = useState("");

  // Filter tab Notula
  const [notulaTenant, setNotulaTenant] = useState<string>("all");
  const [notulaStatus, setNotulaStatus] = useState<"all" | "Final" | "Draf">("all");
  const [notulaSearch, setNotulaSearch] = useState("");
  const [readingNotula, setReadingNotula] = useState<MonitoringNotulaItem | null>(null);

  const scopedRegions = useMemo(
    () =>
      includePusat
        ? overview.regions
        : overview.regions.filter((r) => !r.isPusat),
    [overview.regions, includePusat]
  );

  const scopedTenantIds = useMemo(
    () => new Set(scopedRegions.map((r) => r.id)),
    [scopedRegions]
  );

  const tenantFilterOptions = useMemo(
    () =>
      [...scopedRegions].sort(compareByInputOrder),
    [scopedRegions]
  );

  const tenantLabel = (id: string | null) =>
    !id || id === "all"
      ? "Semua Daerah"
      : (tenantFilterOptions.find((t) => t.id === id)?.nama ?? "Semua Daerah");

  const kpi = useMemo(() => {
    const totalWilayah = scopedRegions.length;
    const totalPeserta = scopedRegions.reduce((s, r) => s + r.pesertaTotal, 0);
    const totalHadirUnik = scopedRegions.reduce((s, r) => s + r.pesertaHadirUnik, 0);
    const kehadiranPct =
      totalPeserta > 0 ? Math.min(100, Math.round((totalHadirUnik / totalPeserta) * 100)) : 0;
    const wilayahAbsen = scopedRegions.filter((r) => r.completenessFlags.absensi).length;
    const totalWalkIn = scopedRegions.reduce((s, r) => s + r.walkInCount, 0);

    const wilayahGaleri = scopedRegions.filter((r) => r.completenessFlags.galeri).length;
    const totalAlbum = scopedRegions.reduce((s, r) => s + r.albumCount, 0);
    const totalFoto = scopedRegions.reduce((s, r) => s + r.albumPhotoSum, 0);
    const totalKontribusi = scopedRegions.reduce((s, r) => s + r.contributionCount, 0);

    const wilayahMateri = scopedRegions.filter((r) => r.completenessFlags.materi).length;
    const totalMateri = scopedRegions.reduce((s, r) => s + r.materiCount, 0);
    const materiLinked = scopedRegions.reduce((s, r) => s + r.materiWithLinkCount, 0);

    const wilayahNotula = scopedRegions.filter((r) => r.completenessFlags.notula).length;
    const totalNotula = scopedRegions.reduce((s, r) => s + r.notulaCount, 0);
    const totalNotulaFinal = scopedRegions.reduce((s, r) => s + r.notulaFinalCount, 0);

    return {
      totalWilayah,
      totalPeserta,
      totalHadirUnik,
      kehadiranPct,
      wilayahAbsen,
      totalWalkIn,
      wilayahGaleri,
      totalAlbum,
      totalFoto,
      totalKontribusi,
      wilayahMateri,
      totalMateri,
      materiLinked,
      wilayahNotula,
      totalNotula,
      totalNotulaFinal,
    };
  }, [scopedRegions]);

  const filteredRegions = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rows = scopedRegions.filter((r) => {
      if (completenessFilter === "complete" && r.completenessScore < 4) return false;
      if (
        completenessFilter === "partial" &&
        (r.completenessScore === 0 || r.completenessScore === 4)
      ) {
        return false;
      }
      if (completenessFilter === "empty" && r.completenessScore > 0) return false;
      if (!q) return true;
      return (
        r.nama.toLowerCase().includes(q) ||
        r.slug.toLowerCase().includes(q) ||
        (r.kota ?? "").toLowerCase().includes(q)
      );
    });

    return [...rows].sort((a, b) => {
      switch (sortBy) {
        case "kehadiran_desc":
          return (
            b.kehadiranPct - a.kehadiranPct ||
            b.pesertaHadirUnik - a.pesertaHadirUnik ||
            a.nama.localeCompare(b.nama, "id")
          );
        case "kehadiran_asc":
          return (
            a.kehadiranPct - b.kehadiranPct ||
            a.pesertaHadirUnik - b.pesertaHadirUnik ||
            a.nama.localeCompare(b.nama, "id")
          );
        case "kelengkapan_desc":
          return (
            b.completenessScore - a.completenessScore ||
            b.kehadiranPct - a.kehadiranPct ||
            a.nama.localeCompare(b.nama, "id")
          );
        case "aktivitas_desc": {
          const ta = a.lastActivityAt ? Date.parse(a.lastActivityAt) : 0;
          const tb = b.lastActivityAt ? Date.parse(b.lastActivityAt) : 0;
          return tb - ta || a.nama.localeCompare(b.nama, "id");
        }
        case "nama":
          return Number(b.isPusat) - Number(a.isPusat) || a.nama.localeCompare(b.nama, "id");
        case "input_asc":
        default:
          return compareByInputOrder(a, b);
      }
    });
  }, [scopedRegions, query, completenessFilter, sortBy]);

  const scopedAlbums = useMemo(
    () => overview.albums.filter((a) => scopedTenantIds.has(a.tenantId)),
    [overview.albums, scopedTenantIds]
  );

  const scopedContributions = useMemo(
    () => overview.contributions.filter((c) => scopedTenantIds.has(c.tenantId)),
    [overview.contributions, scopedTenantIds]
  );

  const filteredAlbums = useMemo(() => {
    const q = galeriSearch.trim().toLowerCase();
    return scopedAlbums.filter((a) => {
      if (galeriTenant !== "all" && a.tenantId !== galeriTenant) return false;
      if (!q) return true;
      return `${a.judul} ${a.lokasi} ${a.tenantNama} ${a.deskripsi}`.toLowerCase().includes(q);
    });
  }, [scopedAlbums, galeriTenant, galeriSearch]);

  const filteredContributions = useMemo(() => {
    const q = galeriSearch.trim().toLowerCase();
    return scopedContributions.filter((c) => {
      if (galeriTenant !== "all" && c.tenantId !== galeriTenant) return false;
      if (!q) return true;
      return `${c.uploaderName} ${c.tenantNama}`.toLowerCase().includes(q);
    });
  }, [scopedContributions, galeriTenant, galeriSearch]);

  const scopedMaterials = useMemo(
    () => overview.materials.filter((m) => scopedTenantIds.has(m.tenantId)),
    [overview.materials, scopedTenantIds]
  );

  const filteredMaterials = useMemo(() => {
    const q = materiSearch.trim().toLowerCase();
    return scopedMaterials.filter((m) => {
      if (materiTenant !== "all" && m.tenantId !== materiTenant) return false;
      if (materiFormat === "PPT") {
        if (m.format !== "PPT" && m.format !== "PPTX") return false;
      } else if (materiFormat !== "all" && m.format !== materiFormat) {
        return false;
      }
      if (!q) return true;
      return `${m.judul} ${m.pemateri} ${m.jabatan} ${m.sesi} ${m.tenantNama}`
        .toLowerCase()
        .includes(q);
    });
  }, [scopedMaterials, materiTenant, materiFormat, materiSearch]);

  const scopedMinutes = useMemo(
    () => overview.minutes.filter((n) => scopedTenantIds.has(n.tenantId)),
    [overview.minutes, scopedTenantIds]
  );

  const filteredMinutes = useMemo(() => {
    const q = notulaSearch.trim().toLowerCase();
    return scopedMinutes.filter((n) => {
      if (notulaTenant !== "all" && n.tenantId !== notulaTenant) return false;
      if (notulaStatus !== "all" && n.status !== notulaStatus) return false;
      if (!q) return true;
      const sesiText = n.sesi.map((s) => `${s.tema} ${s.pengisi} ${s.isi}`).join(" ");
      return `${n.judul} ${n.notulis} ${n.tempat} ${n.tenantNama} ${sesiText}`
        .toLowerCase()
        .includes(q);
    });
  }, [scopedMinutes, notulaTenant, notulaStatus, notulaSearch]);

  const daerahOnlyCount = useMemo(
    () => overview.regions.filter((r) => !r.isPusat).length,
    [overview.regions]
  );

  return (
    <AdminPage className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col gap-3.5 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0 space-y-1.5">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-brand-gold/40 bg-gold-50 px-3 py-1 text-[11px] font-semibold text-brand-gold-text">
            <Globe className="size-3.5" aria-hidden="true" />
            <span>
              Pantauan Nasional &bull;{" "}
              {includePusat
                ? `Pusat + ${daerahOnlyCount} Daerah`
                : `${daerahOnlyCount} BMH Daerah`}
            </span>
          </div>
          <h1 className="font-heading text-2xl font-bold text-primary sm:text-[28px]">
            Monitoring Seluruh Daerah
          </h1>
          <p className="text-xs text-ink-muted sm:text-sm">
            Pantau rasio kehadiran peserta, dokumentasi galeri, materi presentasi, dan notula rapat tiap wilayah BMH dalam satu layar.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 lg:shrink-0 lg:flex-nowrap">
          <div
            role="group"
            aria-label="Cakupan wilayah monitoring"
            className="inline-flex items-center rounded-xl border border-line bg-white p-1 shadow-2xs"
          >
            <button
              type="button"
              onClick={() => {
                setIncludePusat(false);
                setGaleriTenant("all");
                setMateriTenant("all");
                setNotulaTenant("all");
              }}
              className={cn(
                "cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                !includePusat
                  ? "bg-primary text-white"
                  : "text-ink-muted hover:text-primary"
              )}
            >
              Hanya Daerah ({daerahOnlyCount})
            </button>
            <button
              type="button"
              onClick={() => setIncludePusat(true)}
              className={cn(
                "cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                includePusat
                  ? "bg-primary text-white"
                  : "text-ink-muted hover:text-primary"
              )}
            >
              Semua (+ Pusat)
            </button>
          </div>

          <Link
            href="/kelola-daerah"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-line bg-white px-4 text-xs font-semibold text-primary shadow-2xs transition-colors hover:border-ring hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Building2 className="size-4 text-brand-green-text" aria-hidden="true" />
            <span>Kelola Daerah</span>
          </Link>
        </div>
      </div>

      {/* Strip 4 KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {/* 1. Hero Absensi Kehadiran */}
        <div className="flex flex-col justify-between rounded-2xl bg-primary p-4 text-white shadow-sm sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-white/85">Absensi Kehadiran</p>
            <UserCheck className="hidden size-4 text-brand-gold-soft sm:block" aria-hidden="true" />
          </div>

          <div className="mt-2.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="font-heading text-2xl font-bold tabular-nums sm:text-[28px]">
              {kpi.totalHadirUnik.toLocaleString("id-ID")}
              <span className="text-base font-semibold text-white/70">
                {" "}
                / {kpi.totalPeserta.toLocaleString("id-ID")}
              </span>
            </span>
            <span className="font-heading text-sm font-bold text-brand-gold-soft tabular-nums">
              {kpi.kehadiranPct}%
            </span>
          </div>

          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full bg-brand-green transition-[width] duration-300"
              style={{ width: `${kpi.kehadiranPct}%` }}
            />
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="inline-flex w-fit items-center rounded-full bg-brand-gold-soft px-2.5 py-0.5 text-[11px] font-semibold text-brand-green-night tabular-nums">
              {kpi.wilayahAbsen}/{kpi.totalWilayah} wilayah aktif
            </span>
            {kpi.totalWalkIn > 0 && (
              <span className="hidden text-[11px] text-white/80 tabular-nums sm:inline">
                +{kpi.totalWalkIn} walk-in
              </span>
            )}
          </div>
        </div>

        {/* 2. Galeri Kegiatan */}
        <Card className="rounded-2xl border-line bg-white shadow-2xs">
          <CardContent className="flex h-full flex-col justify-between p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-ink-muted">Galeri Kegiatan</p>
              <span className="hidden size-8 shrink-0 items-center justify-center rounded-[10px] bg-green-100/60 text-brand-green-text sm:flex">
                <Images className="size-4" aria-hidden="true" />
              </span>
            </div>

            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="font-heading text-2xl font-bold text-primary tabular-nums sm:text-[28px]">
                {kpi.wilayahGaleri}
              </span>
              <span className="text-sm font-semibold text-ink-muted tabular-nums">
                / {kpi.totalWilayah} wilayah
              </span>
            </div>

            <div className="mt-3">
              <span className="inline-flex w-fit items-center rounded-full bg-green-100/60 px-2.5 py-0.5 text-[11px] font-semibold text-brand-green-text tabular-nums">
                {kpi.totalAlbum} album &bull; {kpi.totalFoto.toLocaleString("id-ID")} foto
                {kpi.totalKontribusi > 0 ? ` (+${kpi.totalKontribusi})` : ""}
              </span>
            </div>
          </CardContent>
        </Card>

        {/* 3. Materi Presentasi */}
        <Card className="rounded-2xl border-line bg-white shadow-2xs">
          <CardContent className="flex h-full flex-col justify-between p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-ink-muted">Materi Presentasi</p>
              <span className="hidden size-8 shrink-0 items-center justify-center rounded-[10px] bg-gold-50 text-brand-gold-text sm:flex">
                <Presentation className="size-4" aria-hidden="true" />
              </span>
            </div>

            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="font-heading text-2xl font-bold text-primary tabular-nums sm:text-[28px]">
                {kpi.wilayahMateri}
              </span>
              <span className="text-sm font-semibold text-ink-muted tabular-nums">
                / {kpi.totalWilayah} wilayah
              </span>
            </div>

            <div className="mt-3">
              <span className="inline-flex w-fit items-center rounded-full bg-gold-50 px-2.5 py-0.5 text-[11px] font-semibold text-brand-gold-text tabular-nums">
                {kpi.totalMateri} materi &bull; {kpi.materiLinked} bertautan
              </span>
            </div>
          </CardContent>
        </Card>

        {/* 4. Notula Rapat */}
        <Card className="rounded-2xl border-line bg-white shadow-2xs">
          <CardContent className="flex h-full flex-col justify-between p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-ink-muted">Notula Rapat</p>
              <span className="hidden size-8 shrink-0 items-center justify-center rounded-[10px] bg-green-100/60 text-brand-green-text sm:flex">
                <NotebookPen className="size-4" aria-hidden="true" />
              </span>
            </div>

            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="font-heading text-2xl font-bold text-primary tabular-nums sm:text-[28px]">
                {kpi.wilayahNotula}
              </span>
              <span className="text-sm font-semibold text-ink-muted tabular-nums">
                / {kpi.totalWilayah} wilayah
              </span>
            </div>

            <div className="mt-3">
              <span className="inline-flex w-fit items-center rounded-full bg-green-100/60 px-2.5 py-0.5 text-[11px] font-semibold text-brand-green-text tabular-nums">
                {kpi.totalNotula} notula &bull; {kpi.totalNotulaFinal} final
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs Utama */}
      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab((v as MonitoringTab) || "ringkasan")}
        className="space-y-4"
      >
        <div className="-mx-1 overflow-x-auto px-1 py-1 no-scrollbar">
          <TabsList className="group-data-horizontal/tabs:h-auto inline-flex w-max items-center gap-1 rounded-xl border border-line bg-white p-1.5 shadow-2xs">
            <TabsTrigger
              value="ringkasan"
              className="group/tab h-9 flex-none shrink-0 cursor-pointer gap-2 rounded-lg border-0 px-3.5 text-xs font-semibold text-ink-muted transition-colors hover:bg-surface hover:text-primary data-active:bg-primary data-active:text-white data-active:shadow-2xs sm:text-[13px]"
            >
              <Building2 className="size-3.5" aria-hidden="true" />
              Ringkasan Daerah
              <span className="rounded-full bg-surface px-1.5 py-0.5 text-[11px] tabular-nums text-ink-muted group-data-active/tab:bg-white/20 group-data-active/tab:text-white">{scopedRegions.length}</span>
            </TabsTrigger>
            <TabsTrigger
              value="galeri"
              className="group/tab h-9 flex-none shrink-0 cursor-pointer gap-2 rounded-lg border-0 px-3.5 text-xs font-semibold text-ink-muted transition-colors hover:bg-surface hover:text-primary data-active:bg-primary data-active:text-white data-active:shadow-2xs sm:text-[13px]"
            >
              <Images className="size-3.5" aria-hidden="true" />
              Galeri Kegiatan
              <span className="rounded-full bg-surface px-1.5 py-0.5 text-[11px] tabular-nums text-ink-muted group-data-active/tab:bg-white/20 group-data-active/tab:text-white">{scopedAlbums.length + scopedContributions.length}</span>
            </TabsTrigger>
            <TabsTrigger
              value="materi"
              className="group/tab h-9 flex-none shrink-0 cursor-pointer gap-2 rounded-lg border-0 px-3.5 text-xs font-semibold text-ink-muted transition-colors hover:bg-surface hover:text-primary data-active:bg-primary data-active:text-white data-active:shadow-2xs sm:text-[13px]"
            >
              <BookOpen className="size-3.5" aria-hidden="true" />
              Materi Presentasi
              <span className="rounded-full bg-surface px-1.5 py-0.5 text-[11px] tabular-nums text-ink-muted group-data-active/tab:bg-white/20 group-data-active/tab:text-white">{scopedMaterials.length}</span>
            </TabsTrigger>
            <TabsTrigger
              value="notula"
              className="group/tab h-9 flex-none shrink-0 cursor-pointer gap-2 rounded-lg border-0 px-3.5 text-xs font-semibold text-ink-muted transition-colors hover:bg-surface hover:text-primary data-active:bg-primary data-active:text-white data-active:shadow-2xs sm:text-[13px]"
            >
              <NotebookPen className="size-3.5" aria-hidden="true" />
              Notula Rapat
              <span className="rounded-full bg-surface px-1.5 py-0.5 text-[11px] tabular-nums text-ink-muted group-data-active/tab:bg-white/20 group-data-active/tab:text-white">{scopedMinutes.length}</span>
            </TabsTrigger>
          </TabsList>
        </div>

        {/* ================= TAB 1: RINGKASAN DAERAH ================= */}
        <TabsContent value="ringkasan" className="space-y-4">
          <div className="flex flex-col gap-2.5 rounded-2xl border border-line bg-white p-3.5 shadow-2xs sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="relative flex-1 sm:min-w-[220px] sm:max-w-sm">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari nama daerah atau kota..."
                aria-label="Cari daerah"
                className="h-10 rounded-xl border-line bg-surface pl-9 text-sm"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={completenessFilter}
                onValueChange={(v) =>
                  setCompletenessFilter((v as CompletenessFilter) || "all")
                }
              >
                <SelectTrigger className="h-10 min-w-[165px] rounded-xl border-line bg-white text-xs font-medium">
                  <SelectValue placeholder="Filter kelengkapan">
                    {(v: string | null) => COMPLETENESS_LABELS[v ?? "all"] ?? "Semua Kelengkapan"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Kelengkapan</SelectItem>
                  <SelectItem value="complete">Lengkap (4/4 Pilar)</SelectItem>
                  <SelectItem value="partial">Sebagian (1–3/4)</SelectItem>
                  <SelectItem value="empty">Belum Mulai (0/4)</SelectItem>
                </SelectContent>
              </Select>

              <Select
                value={sortBy}
                onValueChange={(v) => setSortBy((v as SortOption) || "input_asc")}
              >
                <SelectTrigger className="h-10 min-w-[180px] rounded-xl border-line bg-white text-xs font-medium">
                  <SelectValue placeholder="Urutkan">
                    {(v: string | null) => SORT_LABELS[v ?? "input_asc"] ?? "Urutkan"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="input_asc">Urut: Input Pertama</SelectItem>
                  <SelectItem value="nama">Urut: Nama Daerah (A–Z)</SelectItem>
                  <SelectItem value="kehadiran_desc">Urut: Kehadiran Tertinggi</SelectItem>
                  <SelectItem value="kehadiran_asc">Urut: Kehadiran Terendah</SelectItem>
                  <SelectItem value="kelengkapan_desc">Urut: Kelengkapan Tertinggi</SelectItem>
                  <SelectItem value="aktivitas_desc">Urut: Aktivitas Terbaru</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {filteredRegions.length === 0 ? (
              <div className="rounded-2xl border border-line bg-white p-8 text-center text-xs text-ink-muted">
                Tidak ada daerah yang sesuai filter.
              </div>
            ) : (
              filteredRegions.map((r) => (
                <Card key={r.id} className="rounded-2xl border-line bg-white shadow-2xs">
                  <CardContent className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Link
                            href={`/monitoring-daerah/${r.slug}`}
                            className="font-heading text-sm font-bold text-primary hover:underline"
                          >
                            {r.nama}
                          </Link>
                          {r.isPusat && (
                            <Badge className="border-brand-gold/40 bg-gold-100 text-[10px] font-semibold text-brand-gold-text">
                              Pusat
                            </Badge>
                          )}
                          {!r.isActive && (
                            <Badge
                              variant="outline"
                              className="border-red-200 bg-red-50 text-[10px] text-danger"
                            >
                              Nonaktif
                            </Badge>
                          )}
                        </div>
                        <p className="text-[11px] text-ink-muted">
                          {r.kota || `/${r.slug}`} &bull; Update:{" "}
                          {formatShortWib(r.lastActivityAt)}
                        </p>
                      </div>
                      <CompletenessBadge score={r.completenessScore} />
                    </div>

                    <div className="space-y-1.5 rounded-xl bg-surface p-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-ink-muted">Absensi Kehadiran</span>
                        <span className="font-heading font-bold text-primary tabular-nums">
                          {r.pesertaHadirUnik} / {r.pesertaTotal} ({r.kehadiranPct}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white">
                        <div
                          className="h-full rounded-full bg-brand-green"
                          style={{ width: `${r.kehadiranPct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-ink-muted tabular-nums">
                        <span>
                          Sesi aktif: {r.sessionsActive}/{r.sessionsTotal}
                        </span>
                        <span>
                          {r.totalCheckIn} check-in
                          {r.walkInCount > 0 ? ` (${r.walkInCount} walk-in)` : ""}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                      <div className="rounded-xl border border-line bg-white p-2">
                        <p className="text-ink-muted">Galeri</p>
                        <p className="mt-0.5 font-bold text-primary tabular-nums">
                          {r.albumCount} alb
                        </p>
                        <p className="text-[10px] text-ink-muted tabular-nums">
                          {r.albumPhotoSum} foto
                          {r.contributionCount > 0 ? ` +${r.contributionCount}` : ""}
                        </p>
                      </div>
                      <div className="rounded-xl border border-line bg-white p-2">
                        <p className="text-ink-muted">Materi</p>
                        <p className="mt-0.5 font-bold text-primary tabular-nums">
                          {r.materiCount}
                        </p>
                        <p className="text-[10px] text-ink-muted tabular-nums">
                          {r.materiWithLinkCount} bertautan
                        </p>
                      </div>
                      <div className="rounded-xl border border-line bg-white p-2">
                        <p className="text-ink-muted">Notula</p>
                        <p className="mt-0.5 font-bold text-primary tabular-nums">
                          {r.notulaCount}
                        </p>
                        <p className="text-[10px] text-ink-muted tabular-nums">
                          {r.notulaFinalCount} final
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <Link
                        href={`/monitoring-daerah/${r.slug}`}
                        className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-xl border border-line bg-white px-3 text-xs font-semibold text-primary transition-colors hover:bg-secondary"
                      >
                        <Eye className="size-3.5" aria-hidden="true" />
                        <span>Detail</span>
                      </Link>
                      <EnterTenantButton slug={r.slug} nama={r.nama} label="Masuk" />
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>

          {/* Desktop Table */}
          <Card className="hidden overflow-hidden rounded-2xl border-line bg-white shadow-2xs md:block">
            <CardHeader className="flex flex-row items-center justify-between border-b border-line pb-3.5">
              <CardTitle className="flex items-center gap-2 font-heading text-base font-bold text-primary">
                <Activity className="size-4 text-brand-green-text" aria-hidden="true" />
                Matriks Monitoring Daerah ({filteredRegions.length})
              </CardTitle>
              <span className="text-xs text-ink-muted">
                Rasio absensi = peserta terdaftar unik hadir / total peserta terdaftar
              </span>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader className="bg-surface">
                  <TableRow className="border-line hover:bg-surface">
                    <TableHead className="text-xs font-bold text-ink-muted">Daerah</TableHead>
                    <TableHead className="text-xs font-bold text-ink-muted">
                      Absensi (Hadir / Total)
                    </TableHead>
                    <TableHead className="text-xs font-bold text-ink-muted">Galeri Kegiatan</TableHead>
                    <TableHead className="text-xs font-bold text-ink-muted">Materi</TableHead>
                    <TableHead className="text-xs font-bold text-ink-muted">Notula Rapat</TableHead>
                    <TableHead className="text-right text-xs font-bold text-ink-muted">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredRegions.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="py-12 text-center text-xs text-ink-muted">
                        Tidak ada daerah yang sesuai filter.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredRegions.map((r) => (
                      <TableRow key={r.id} className="border-line align-top hover:bg-surface/60">
                        <TableCell className="py-3.5">
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Link
                                href={`/monitoring-daerah/${r.slug}`}
                                className="font-heading text-sm font-bold text-primary hover:underline"
                              >
                                {r.nama}
                              </Link>
                              {r.isPusat && (
                                <Badge className="border-brand-gold/40 bg-gold-100 text-[10px] font-semibold text-brand-gold-text">
                                  Pusat
                                </Badge>
                              )}
                              {!r.isActive && (
                                <Badge
                                  variant="outline"
                                  className="border-red-200 bg-red-50 text-[10px] text-danger"
                                >
                                  Nonaktif
                                </Badge>
                              )}
                              <CompletenessBadge score={r.completenessScore} />
                            </div>
                            <p className="text-[11px] text-ink-muted">
                              {r.kota ? `${r.kota} • ` : ""}/{r.slug}
                            </p>
                            <PilarDots row={r} />
                          </div>
                        </TableCell>

                        <TableCell className="min-w-[180px] py-3.5">
                          <div className="space-y-1.5">
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="font-heading text-sm font-bold text-primary tabular-nums">
                                {r.pesertaHadirUnik} / {r.pesertaTotal}
                              </span>
                              <span className="text-xs font-bold text-brand-green-text tabular-nums">
                                {r.kehadiranPct}%
                              </span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface">
                              <div
                                className="h-full rounded-full bg-brand-green transition-[width] duration-300"
                                style={{ width: `${r.kehadiranPct}%` }}
                              />
                            </div>
                            <p className="text-[11px] text-ink-muted tabular-nums">
                              {r.sessionsActive}/{r.sessionsTotal} sesi aktif &bull;{" "}
                              {r.totalCheckIn} check-in
                              {r.walkInCount > 0 ? ` (+${r.walkInCount} walk-in)` : ""}
                            </p>
                          </div>
                        </TableCell>

                        <TableCell className="py-3.5">
                          {r.albumCount > 0 || r.contributionCount > 0 ? (
                            <div className="space-y-1">
                              <Badge className="border-brand-green/25 bg-green-100/70 text-[11px] font-semibold text-brand-green-deep tabular-nums">
                                {r.albumCount} album &bull; {r.albumPhotoSum} foto
                              </Badge>
                              {r.contributionCount > 0 && (
                                <p className="text-[11px] text-ink-muted tabular-nums">
                                  +{r.contributionCount} foto kontributor
                                </p>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-ink-muted">Belum ada</span>
                          )}
                        </TableCell>

                        <TableCell className="py-3.5">
                          {r.materiCount > 0 ? (
                            <div className="space-y-1">
                              <Badge className="border-brand-gold/40 bg-gold-50 text-[11px] font-semibold text-brand-gold-text tabular-nums">
                                {r.materiCount} materi
                              </Badge>
                              <p className="text-[11px] text-ink-muted tabular-nums">
                                {r.materiWithLinkCount} ada tautan
                              </p>
                            </div>
                          ) : (
                            <span className="text-xs text-ink-muted">Belum ada</span>
                          )}
                        </TableCell>

                        <TableCell className="py-3.5">
                          {r.notulaCount > 0 ? (
                            <div className="space-y-1">
                              <Badge className="border-brand-green/25 bg-green-100/70 text-[11px] font-semibold text-brand-green-deep tabular-nums">
                                {r.notulaCount} notula
                              </Badge>
                              <p className="text-[11px] text-ink-muted tabular-nums">
                                {r.notulaFinalCount} Final
                                {r.notulaDraftCount > 0 ? ` • ${r.notulaDraftCount} Draf` : ""}
                              </p>
                            </div>
                          ) : (
                            <span className="text-xs text-ink-muted">Belum ada</span>
                          )}
                        </TableCell>

                        <TableCell className="py-3.5 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Link
                              href={`/monitoring-daerah/${r.slug}`}
                              className="inline-flex h-8 items-center gap-1 rounded-xl border border-line bg-white px-2.5 text-xs font-semibold text-primary transition-colors hover:border-ring hover:bg-secondary"
                            >
                              <Eye className="size-3.5 text-brand-green-text" aria-hidden="true" />
                              <span>Detail</span>
                            </Link>
                            <EnterTenantButton slug={r.slug} nama={r.nama} label="Masuk" />
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ================= TAB 2: GALERI KEGIATAN ================= */}
        <TabsContent value="galeri" className="space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-3.5 shadow-2xs lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="Jenis galeri"
                className="inline-flex rounded-xl border border-line bg-surface p-1"
              >
                <button
                  type="button"
                  onClick={() => setGaleriKind("album")}
                  className={cn(
                    "cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                    galeriKind === "album"
                      ? "bg-primary text-white"
                      : "text-ink-muted hover:text-primary"
                  )}
                >
                  Album Resmi ({filteredAlbums.length})
                </button>
                <button
                  type="button"
                  onClick={() => setGaleriKind("kontribusi")}
                  className={cn(
                    "cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                    galeriKind === "kontribusi"
                      ? "bg-primary text-white"
                      : "text-ink-muted hover:text-primary"
                  )}
                >
                  Foto Kontributor ({filteredContributions.length})
                </button>
              </div>

              <Select
                value={galeriTenant}
                onValueChange={(v) => setGaleriTenant(v ?? "all")}
              >
                <SelectTrigger className="h-10 min-w-[190px] rounded-xl border-line bg-white text-xs font-medium">
                  <SelectValue placeholder="Semua Daerah">
                    {(v: string | null) => tenantLabel(v)}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Daerah</SelectItem>
                  {tenantFilterOptions.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.nama}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="relative w-full lg:w-72">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <Input
                value={galeriSearch}
                onChange={(e) => setGaleriSearch(e.target.value)}
                placeholder={
                  galeriKind === "album"
                    ? "Cari judul album, lokasi, daerah..."
                    : "Cari nama pengunggah atau daerah..."
                }
                aria-label="Cari galeri kegiatan"
                className="h-10 rounded-xl border-line bg-surface pl-9 text-sm"
              />
            </div>
          </div>

          {galeriKind === "album" ? (
            filteredAlbums.length === 0 ? (
              <Card className="rounded-2xl border-line bg-white shadow-2xs">
                <CardContent className="py-12 text-center text-xs text-ink-muted">
                  <Images className="mx-auto mb-2 size-8 text-ink-muted/40" aria-hidden="true" />
                  Belum ada album foto kegiatan yang cocok dengan filter.
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredAlbums.map((album) => (
                  <Card
                    key={`${album.tenantId}-${album.id}`}
                    className="flex flex-col overflow-hidden rounded-2xl border-line bg-white shadow-2xs"
                  >
                    <div className="relative aspect-video w-full bg-surface">
                      <Image
                        src={album.coverUrl}
                        alt={`Sampul ${album.judul}`}
                        fill
                        sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw"
                        className="object-cover"
                      />
                      <span className="absolute top-2.5 left-2.5 inline-flex items-center rounded-full bg-brand-green-night/85 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-xs">
                        {album.tenantNama}
                      </span>
                      <span className="absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-full bg-black/65 px-2.5 py-0.5 text-[11px] font-semibold text-white tabular-nums">
                        <Camera className="size-3" aria-hidden="true" />
                        {album.jumlahFoto} foto
                      </span>
                    </div>
                    <CardContent className="flex flex-1 flex-col justify-between gap-3 p-4">
                      <div className="space-y-1.5">
                        <h3 className="line-clamp-2 font-heading text-sm font-bold text-primary">
                          {album.judul}
                        </h3>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-muted">
                          <span className="inline-flex items-center gap-1">
                            <CalendarDays className="size-3" aria-hidden="true" />
                            {album.tanggal}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="size-3" aria-hidden="true" />
                            {album.lokasi}
                          </span>
                        </div>
                        {album.deskripsi && (
                          <p className="line-clamp-2 text-xs text-ink-muted">{album.deskripsi}</p>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 border-t border-line/70 pt-3">
                        <Link
                          href={`/monitoring-daerah/${album.tenantSlug}`}
                          className="text-xs font-semibold text-primary hover:underline"
                        >
                          Lihat Daerah
                        </Link>
                        {album.driveUrl ? (
                          <a
                            href={album.driveUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-semibold text-white transition-colors hover:bg-brand-green-deep"
                          >
                            <span>Buka Drive</span>
                            <ExternalLink className="size-3.5" aria-hidden="true" />
                          </a>
                        ) : (
                          <span className="text-[11px] text-ink-muted">Tanpa tautan Drive</span>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )
          ) : filteredContributions.length === 0 ? (
            <Card className="rounded-2xl border-line bg-white shadow-2xs">
              <CardContent className="py-12 text-center text-xs text-ink-muted">
                <Camera className="mx-auto mb-2 size-8 text-ink-muted/40" aria-hidden="true" />
                Belum ada foto kontributor peserta yang cocok dengan filter.
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {filteredContributions.map((photo) => (
                <button
                  key={`${photo.tenantId}-${photo.id}`}
                  type="button"
                  onClick={() => setLightboxPhoto(photo)}
                  className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-line bg-white text-left shadow-2xs transition-colors hover:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="relative aspect-square w-full bg-surface">
                    <Image
                      src={photo.imageUrl}
                      alt={`Foto oleh ${photo.uploaderName} (${photo.tenantNama})`}
                      fill
                      sizes="(min-width: 1280px) 220px, (min-width: 640px) 33vw, 50vw"
                      className="object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                  <div className="space-y-0.5 p-2.5">
                    <p className="truncate text-xs font-semibold text-primary">
                      {photo.uploaderName}
                    </p>
                    <p className="truncate text-[11px] text-ink-muted">{photo.tenantNama}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </TabsContent>

        {/* ================= TAB 3: MATERI PRESENTASI ================= */}
        <TabsContent value="materi" className="space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-3.5 shadow-2xs lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={materiTenant}
                onValueChange={(v) => setMateriTenant(v ?? "all")}
              >
                <SelectTrigger className="h-10 min-w-[190px] rounded-xl border-line bg-white text-xs font-medium">
                  <SelectValue placeholder="Semua Daerah">
                    {(v: string | null) => tenantLabel(v)}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Daerah</SelectItem>
                  {tenantFilterOptions.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.nama}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <div
                role="group"
                aria-label="Filter format materi"
                className="inline-flex rounded-xl border border-line bg-surface p-1"
              >
                {(["all", "PDF", "PPT", "LINK"] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setMateriFormat(fmt)}
                    className={cn(
                      "cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                      materiFormat === fmt
                        ? "bg-primary text-white"
                        : "text-ink-muted hover:text-primary"
                    )}
                  >
                    {fmt === "all" ? "Semua Format" : fmt === "PPT" ? "PPT/PPTX" : fmt === "LINK" ? "Link" : fmt}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative w-full lg:w-72">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <Input
                value={materiSearch}
                onChange={(e) => setMateriSearch(e.target.value)}
                placeholder="Cari judul, pemateri, sesi, daerah..."
                aria-label="Cari materi presentasi"
                className="h-10 rounded-xl border-line bg-surface pl-9 text-sm"
              />
            </div>
          </div>

          {filteredMaterials.length === 0 ? (
            <Card className="rounded-2xl border-line bg-white shadow-2xs">
              <CardContent className="py-12 text-center text-xs text-ink-muted">
                <Presentation
                  className="mx-auto mb-2 size-8 text-ink-muted/40"
                  aria-hidden="true"
                />
                Belum ada materi presentasi yang cocok dengan filter.
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {filteredMaterials.map((m) => (
                <Card
                  key={`${m.tenantId}-${m.id}`}
                  className="rounded-2xl border-line bg-white shadow-2xs"
                >
                  <CardContent className="flex h-full flex-col justify-between gap-3 p-4">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Badge className="border-brand-green/25 bg-green-100/70 text-[11px] font-semibold text-brand-green-deep">
                          {m.tenantNama}
                        </Badge>
                        <div className="flex items-center gap-1.5">
                          <Badge
                            variant="outline"
                            className={cn(
                              "text-[10px] font-bold",
                              m.format === "PPT" || m.format === "PPTX"
                                ? "border-brand-gold/45 bg-gold-50 text-brand-gold-text"
                                : m.format === "LINK"
                                  ? "border-sky-300 bg-sky-50 text-sky-800"
                                  : "border-brand-green/35 bg-green-100/50 text-primary"
                            )}
                          >
                            {m.format}
                          </Badge>
                          {m.ukuran && m.ukuran !== "0 MB" && (
                            <span className="text-[11px] text-ink-muted tabular-nums">
                              {m.ukuran}
                            </span>
                          )}
                        </div>
                      </div>

                      <h3 className="font-heading text-sm font-bold text-primary">{m.judul}</h3>

                      <div className="space-y-1 text-xs text-ink-muted">
                        <p className="font-medium text-ink">
                          {m.pemateri}
                          {m.jabatan ? ` — ${m.jabatan}` : ""}
                        </p>
                        <p>
                          Sesi: <span className="font-medium text-primary">{m.sesi}</span> &bull;{" "}
                          {m.tanggal}
                          {m.waktu ? ` (${m.waktu})` : ""}
                        </p>
                      </div>

                      {m.deskripsi && (
                        <p className="line-clamp-2 text-xs text-ink-muted">{m.deskripsi}</p>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-line/70 pt-3">
                      <Link
                        href={`/monitoring-daerah/${m.tenantSlug}`}
                        className="text-xs font-semibold text-primary hover:underline"
                      >
                        Detail Daerah
                      </Link>
                      {m.driveUrl ? (
                        <a
                          href={m.driveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-semibold text-white transition-colors hover:bg-brand-green-deep"
                        >
                          <span>Buka / Unduh</span>
                          <ArrowUpRight className="size-3.5" aria-hidden="true" />
                        </a>
                      ) : (
                        <span className="text-[11px] text-ink-muted">Belum ada tautan</span>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* ================= TAB 4: NOTULA RAPAT ================= */}
        <TabsContent value="notula" className="space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-3.5 shadow-2xs lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={notulaTenant}
                onValueChange={(v) => setNotulaTenant(v ?? "all")}
              >
                <SelectTrigger className="h-10 min-w-[190px] rounded-xl border-line bg-white text-xs font-medium">
                  <SelectValue placeholder="Semua Daerah">
                    {(v: string | null) => tenantLabel(v)}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Daerah</SelectItem>
                  {tenantFilterOptions.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.nama}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <div
                role="group"
                aria-label="Filter status notula"
                className="inline-flex rounded-xl border border-line bg-surface p-1"
              >
                {(["all", "Final", "Draf"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setNotulaStatus(st)}
                    className={cn(
                      "cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                      notulaStatus === st
                        ? "bg-primary text-white"
                        : "text-ink-muted hover:text-primary"
                    )}
                  >
                    {st === "all" ? "Semua Status" : st}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative w-full lg:w-72">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <Input
                value={notulaSearch}
                onChange={(e) => setNotulaSearch(e.target.value)}
                placeholder="Cari judul, notulis, topik, daerah..."
                aria-label="Cari notula rapat"
                className="h-10 rounded-xl border-line bg-surface pl-9 text-sm"
              />
            </div>
          </div>

          {filteredMinutes.length === 0 ? (
            <Card className="rounded-2xl border-line bg-white shadow-2xs">
              <CardContent className="py-12 text-center text-xs text-ink-muted">
                <NotebookPen
                  className="mx-auto mb-2 size-8 text-ink-muted/40"
                  aria-hidden="true"
                />
                Belum ada notula rapat yang cocok dengan filter.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {filteredMinutes.map((n) => (
                <Card
                  key={`${n.tenantId}-${n.id}`}
                  className="rounded-2xl border-line bg-white shadow-2xs"
                >
                  <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge className="border-brand-green/25 bg-green-100/70 text-[11px] font-semibold text-brand-green-deep">
                          {n.tenantNama}
                        </Badge>
                        <Badge
                          variant="outline"
                          className={cn(
                            "gap-1 text-[11px] font-semibold",
                            n.status === "Final"
                              ? "border-brand-green/35 bg-green-100 text-brand-green-deep"
                              : "border-brand-gold/45 bg-gold-50 text-brand-gold-text"
                          )}
                        >
                          {n.status === "Final" ? (
                            <CheckCircle2 className="size-3" aria-hidden="true" />
                          ) : (
                            <Clock className="size-3" aria-hidden="true" />
                          )}
                          {n.status}
                        </Badge>
                      </div>

                      <h3 className="font-heading text-base font-bold text-primary">{n.judul}</h3>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays className="size-3.5" aria-hidden="true" />
                          {n.tanggal} ({n.waktu})
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="size-3.5" aria-hidden="true" />
                          {n.tempat}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <FileText className="size-3.5" aria-hidden="true" />
                          Notulis: {n.notulis}
                        </span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Users className="size-3.5" aria-hidden="true" />
                          {n.jumlahPeserta} peserta &bull; {n.sesi.length} sesi
                        </span>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setReadingNotula(n)}
                        className="h-9 gap-1.5 rounded-xl border-line bg-white px-3 text-xs font-semibold text-primary hover:bg-secondary"
                      >
                        <Eye className="size-3.5 text-brand-green-text" aria-hidden="true" />
                        Baca Notula
                      </Button>
                      {n.driveUrl && (
                        <a
                          href={n.driveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-semibold text-white transition-colors hover:bg-brand-green-deep"
                        >
                          <span>Drive</span>
                          <ExternalLink className="size-3.5" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Dialog Pratinjau Foto Kontributor */}
      <Dialog
        open={Boolean(lightboxPhoto)}
        onOpenChange={(open) => {
          if (!open) setLightboxPhoto(null);
        }}
      >
        <DialogContent className="max-w-xl rounded-2xl border-line bg-white p-4 sm:max-w-xl sm:p-5">
          {lightboxPhoto && (
            <>
              <DialogHeader>
                <DialogTitle className="font-heading text-base font-bold text-primary">
                  Foto Kontributor — {lightboxPhoto.tenantNama}
                </DialogTitle>
                <DialogDescription className="text-xs text-ink-muted">
                  Diunggah oleh <strong className="text-primary">{lightboxPhoto.uploaderName}</strong>{" "}
                  pada {formatShortWib(lightboxPhoto.createdAt)}
                </DialogDescription>
              </DialogHeader>
              <div className="relative aspect-4/3 w-full overflow-hidden rounded-xl bg-surface">
                <Image
                  src={lightboxPhoto.imageUrl}
                  alt={`Foto dari ${lightboxPhoto.uploaderName}`}
                  fill
                  sizes="(min-width: 640px) 540px, 95vw"
                  className="object-contain"
                />
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Dialog Baca Notula Lengkap */}
      <Dialog
        open={Boolean(readingNotula)}
        onOpenChange={(open) => {
          if (!open) setReadingNotula(null);
        }}
      >
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto rounded-2xl border-line bg-white p-5 sm:max-w-2xl">
          {readingNotula && (
            <div className="space-y-4">
              <DialogHeader className="pr-8">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge className="border-brand-green/25 bg-green-100/70 text-[11px] font-semibold text-brand-green-deep">
                    {readingNotula.tenantNama}
                  </Badge>
                  <Badge
                    variant="outline"
                    className={cn(
                      "text-[11px] font-semibold",
                      readingNotula.status === "Final"
                        ? "border-brand-green/35 bg-green-100 text-brand-green-deep"
                        : "border-brand-gold/45 bg-gold-50 text-brand-gold-text"
                    )}
                  >
                    {readingNotula.status}
                  </Badge>
                </div>
                <DialogTitle className="font-heading text-lg font-bold text-primary">
                  {readingNotula.judul}
                </DialogTitle>
                <DialogDescription className="text-xs text-ink-muted">
                  {readingNotula.tanggal} &bull; {readingNotula.waktu} &bull;{" "}
                  {readingNotula.tempat} &bull; Notulis: {readingNotula.notulis} &bull;{" "}
                  {readingNotula.jumlahPeserta} peserta
                </DialogDescription>
              </DialogHeader>

              {readingNotula.sesi.length === 0 ? (
                <div className="rounded-xl border border-dashed border-line bg-surface p-6 text-center text-xs text-ink-muted">
                  Belum ada catatan sesi pada notula ini.
                </div>
              ) : (
                <div className="space-y-3">
                  {readingNotula.sesi.map((s, idx) => (
                    <div
                      key={`${s.tema}-${idx}`}
                      className="space-y-2 rounded-xl border border-line bg-surface p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-heading text-sm font-bold text-primary">
                          <Sparkles className="size-3.5 text-brand-green-text" aria-hidden="true" />
                          {s.tema}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-ink-muted ring-1 ring-line">
                          <Mic className="size-3 text-brand-gold-text" aria-hidden="true" />
                          {s.pengisi}
                        </span>
                      </div>
                      <p className="text-sm whitespace-pre-line text-ink">
                        {s.isi || "Tidak ada catatan tertulis."}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                <Link
                  href={`/monitoring-daerah/${readingNotula.tenantSlug}`}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Buka Detail {readingNotula.tenantNama}
                </Link>
                {readingNotula.driveUrl && (
                  <a
                    href={readingNotula.driveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-semibold text-white transition-colors hover:bg-brand-green-deep"
                  >
                    <span>Buka Dokumen Drive</span>
                    <ExternalLink className="size-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </AdminPage>
  );
}
