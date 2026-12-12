"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { cn } from "cn";
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  CalendarCheck,
  CalendarDays,
  Camera,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Images,
  MapPin,
  Mic,
  NotebookPen,
  Presentation,
  Search,
  Sparkles,
  UserCheck,
  UserX,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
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
import { tenantHomePath } from "@/lib/tenant";
import type {
  MonitoringGalleryContributionItem,
  RegionMonitoringDetail,
  RegionParticipantStatus,
} from "@/lib/monitoring-daerah";

type DetailTab = "absensi" | "galeri" | "materi" | "notula";
type ParticipantFilterMode = "hadir" | "belum";

function formatShortWib(iso: string | null): string {
  if (!iso) return "Belum hadir";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Belum hadir";
  return formatToWibDateTime(iso);
}

export function MonitoringDaerahDetail({
  detail,
}: {
  detail: RegionMonitoringDetail;
}) {
  const { tenant, summary, participants } = detail;
  const [activeTab, setActiveTab] = useState<DetailTab>("absensi");
  const [selectedSessionId, setSelectedSessionId] = useState<string>("all");
  const [participantMode, setParticipantMode] = useState<ParticipantFilterMode>("hadir");
  const [participantSearch, setParticipantSearch] = useState("");
  const [lightboxPhoto, setLightboxPhoto] = useState<MonitoringGalleryContributionItem | null>(
    null
  );

  const sessionMap = useMemo(
    () => new Map(detail.sessions.map((s) => [s.id, s])),
    [detail.sessions]
  );

  const participantStats = useMemo(() => {
    const sid = selectedSessionId === "all" ? null : Number(selectedSessionId);
    const q = participantSearch.trim().toLowerCase();

    let hadirTotal = 0;
    let belumTotal = 0;
    const matched: RegionParticipantStatus[] = [];

    for (const p of participants) {
      const isHadir =
        sid === null ? p.hadir : p.attendedSessionIds.includes(sid);
      if (isHadir) hadirTotal += 1;
      else belumTotal += 1;

      if (participantMode === "hadir" && !isHadir) continue;
      if (participantMode === "belum" && isHadir) continue;
      if (
        q &&
        !`${p.nama} ${p.jabatan ?? ""} ${p.perwakilanDaerah}`
          .toLowerCase()
          .includes(q)
      ) {
        continue;
      }
      matched.push(p);
    }

    return { hadirTotal, belumTotal, list: matched };
  }, [participants, selectedSessionId, participantMode, participantSearch]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="space-y-3">
        <Link
          href="/monitoring-daerah"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary transition-colors hover:text-brand-green-text"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          <span>Kembali ke Monitoring Daerah</span>
        </Link>

        <div className="flex flex-col gap-3.5 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-heading text-2xl font-bold text-primary sm:text-[28px]">
                {tenant.nama}
              </h1>
              {tenant.isPusat && (
                <Badge className="border-brand-gold/40 bg-gold-100 text-[11px] font-semibold text-brand-gold-text">
                  Pusat
                </Badge>
              )}
              {!tenant.isActive && (
                <Badge
                  variant="outline"
                  className="border-red-200 bg-red-50 text-[11px] text-danger"
                >
                  Nonaktif
                </Badge>
              )}
            </div>
            <p className="text-xs text-ink-muted sm:text-sm">
              {tenant.kota ? `${tenant.kota} • ` : ""}
              {detail.eventName || `Rapat Kerja ${tenant.nama}`}
              {detail.venueName ? ` • ${detail.venueName}` : ""}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={tenantHomePath(tenant.slug)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-line bg-white px-3 text-xs font-semibold text-primary transition-colors hover:border-ring hover:bg-secondary"
            >
              <span>Lihat Situs</span>
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </Link>
            <EnterTenantButton
              slug={tenant.slug}
              nama={tenant.nama}
              label="Masuk Workspace"
            />
          </div>
        </div>
      </div>

      {/* 4 KPI Cards Daerah */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {/* 1. Kehadiran */}
        <div className="flex flex-col justify-between rounded-2xl bg-primary p-4 text-white shadow-sm sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-white/85">Kehadiran Peserta</p>
            <UserCheck className="hidden size-4 text-brand-gold-soft sm:block" aria-hidden="true" />
          </div>
          <div className="mt-2.5 flex flex-wrap items-baseline gap-x-2">
            <span className="font-heading text-2xl font-bold tabular-nums sm:text-[28px]">
              {summary.pesertaHadirUnik}
              <span className="text-base font-semibold text-white/70">
                {" "}
                / {summary.pesertaTotal}
              </span>
            </span>
            <span className="font-heading text-sm font-bold text-brand-gold-soft tabular-nums">
              {summary.kehadiranPct}%
            </span>
          </div>
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full bg-brand-green transition-[width] duration-300"
              style={{ width: `${summary.kehadiranPct}%` }}
            />
          </div>
          <p className="mt-3 text-[11px] text-white/80 tabular-nums">
            {summary.totalCheckIn} check-in &bull; {summary.walkInCount} walk-in
          </p>
        </div>

        {/* 2. Galeri */}
        <Card className="rounded-2xl border-line bg-white shadow-2xs">
          <CardContent className="flex h-full flex-col justify-between p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-ink-muted">Galeri Kegiatan</p>
              <span className="hidden size-8 shrink-0 items-center justify-center rounded-[10px] bg-green-100/60 text-brand-green-text sm:flex">
                <Images className="size-4" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-2 font-heading text-2xl font-bold text-primary tabular-nums sm:text-[28px]">
              {summary.albumCount}{" "}
              <span className="text-sm font-semibold text-ink-muted">album</span>
            </p>
            <span className="mt-3 inline-flex w-fit items-center rounded-full bg-green-100/60 px-2.5 py-0.5 text-[11px] font-semibold text-brand-green-text tabular-nums">
              {summary.albumPhotoSum} foto
              {summary.contributionCount > 0 ? ` + ${summary.contributionCount} kontributor` : ""}
            </span>
          </CardContent>
        </Card>

        {/* 3. Materi */}
        <Card className="rounded-2xl border-line bg-white shadow-2xs">
          <CardContent className="flex h-full flex-col justify-between p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-ink-muted">Materi Presentasi</p>
              <span className="hidden size-8 shrink-0 items-center justify-center rounded-[10px] bg-gold-50 text-brand-gold-text sm:flex">
                <Presentation className="size-4" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-2 font-heading text-2xl font-bold text-primary tabular-nums sm:text-[28px]">
              {summary.materiCount}{" "}
              <span className="text-sm font-semibold text-ink-muted">dokumen</span>
            </p>
            <span className="mt-3 inline-flex w-fit items-center rounded-full bg-gold-50 px-2.5 py-0.5 text-[11px] font-semibold text-brand-gold-text tabular-nums">
              {summary.materiWithLinkCount} bertautan Drive
            </span>
          </CardContent>
        </Card>

        {/* 4. Notula */}
        <Card className="rounded-2xl border-line bg-white shadow-2xs">
          <CardContent className="flex h-full flex-col justify-between p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-ink-muted">Notula Rapat</p>
              <span className="hidden size-8 shrink-0 items-center justify-center rounded-[10px] bg-green-100/60 text-brand-green-text sm:flex">
                <NotebookPen className="size-4" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-2 font-heading text-2xl font-bold text-primary tabular-nums sm:text-[28px]">
              {summary.notulaCount}{" "}
              <span className="text-sm font-semibold text-ink-muted">notula</span>
            </p>
            <span className="mt-3 inline-flex w-fit items-center rounded-full bg-green-100/60 px-2.5 py-0.5 text-[11px] font-semibold text-brand-green-text tabular-nums">
              {summary.notulaFinalCount} Final &bull; {summary.notulaDraftCount} Draf
            </span>
          </CardContent>
        </Card>
      </div>

      {/* Tabs Detail */}
      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab((v as DetailTab) || "absensi")}
        className="space-y-4"
      >
        <div className="-mx-1 overflow-x-auto px-1 py-1 no-scrollbar">
          <TabsList className="group-data-horizontal/tabs:h-auto inline-flex w-max items-center gap-1 rounded-xl border border-line bg-white p-1.5 shadow-2xs">
            <TabsTrigger
              value="absensi"
              className="group/tab h-9 flex-none shrink-0 cursor-pointer gap-2 rounded-lg border-0 px-3.5 text-xs font-semibold text-ink-muted transition-colors hover:bg-surface hover:text-primary data-active:bg-primary data-active:text-white data-active:shadow-2xs sm:text-[13px]"
            >
              <CalendarCheck className="size-3.5" aria-hidden="true" />
              Absensi Sesi
              <span className="rounded-full bg-surface px-1.5 py-0.5 text-[11px] tabular-nums text-ink-muted group-data-active/tab:bg-white/20 group-data-active/tab:text-white">{detail.sessions.length}</span>
            </TabsTrigger>
            <TabsTrigger
              value="galeri"
              className="group/tab h-9 flex-none shrink-0 cursor-pointer gap-2 rounded-lg border-0 px-3.5 text-xs font-semibold text-ink-muted transition-colors hover:bg-surface hover:text-primary data-active:bg-primary data-active:text-white data-active:shadow-2xs sm:text-[13px]"
            >
              <Images className="size-3.5" aria-hidden="true" />
              Galeri
              <span className="rounded-full bg-surface px-1.5 py-0.5 text-[11px] tabular-nums text-ink-muted group-data-active/tab:bg-white/20 group-data-active/tab:text-white">{detail.albums.length + detail.contributions.length}</span>
            </TabsTrigger>
            <TabsTrigger
              value="materi"
              className="group/tab h-9 flex-none shrink-0 cursor-pointer gap-2 rounded-lg border-0 px-3.5 text-xs font-semibold text-ink-muted transition-colors hover:bg-surface hover:text-primary data-active:bg-primary data-active:text-white data-active:shadow-2xs sm:text-[13px]"
            >
              <BookOpen className="size-3.5" aria-hidden="true" />
              Materi
              <span className="rounded-full bg-surface px-1.5 py-0.5 text-[11px] tabular-nums text-ink-muted group-data-active/tab:bg-white/20 group-data-active/tab:text-white">{detail.materials.length}</span>
            </TabsTrigger>
            <TabsTrigger
              value="notula"
              className="group/tab h-9 flex-none shrink-0 cursor-pointer gap-2 rounded-lg border-0 px-3.5 text-xs font-semibold text-ink-muted transition-colors hover:bg-surface hover:text-primary data-active:bg-primary data-active:text-white data-active:shadow-2xs sm:text-[13px]"
            >
              <NotebookPen className="size-3.5" aria-hidden="true" />
              Notula
              <span className="rounded-full bg-surface px-1.5 py-0.5 text-[11px] tabular-nums text-ink-muted group-data-active/tab:bg-white/20 group-data-active/tab:text-white">{detail.minutes.length}</span>
            </TabsTrigger>
          </TabsList>
        </div>

        {/* ================= TAB 1: ABSENSI ================= */}
        <TabsContent value="absensi" className="space-y-5">
          {/* Kehadiran per Sesi */}
          <Card className="rounded-2xl border-line bg-white shadow-2xs">
            <CardHeader className="border-b border-line pb-3.5">
              <CardTitle className="flex items-center gap-2 font-heading text-base font-bold text-primary">
                <CalendarCheck className="size-4 text-brand-green-text" aria-hidden="true" />
                Kehadiran per Sesi Acara
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4">
              {detail.sessions.length === 0 ? (
                <p className="py-6 text-center text-xs text-ink-muted">
                  Daerah ini belum memiliki sesi acara.
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {detail.sessions.map((s) => (
                    <div
                      key={s.id}
                      className="space-y-2.5 rounded-2xl border border-line bg-surface p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[11px] font-bold tracking-wide text-brand-green-text uppercase">
                            Hari {s.hari}
                          </p>
                          <p className="line-clamp-2 font-heading text-sm font-bold text-primary">
                            {s.nama}
                          </p>
                        </div>
                        <Badge
                          variant="outline"
                          className={cn(
                            "shrink-0 text-[10px] font-semibold",
                            s.isActive
                              ? "border-brand-green/35 bg-green-100 text-brand-green-deep"
                              : "border-line bg-white text-ink-muted"
                          )}
                        >
                          {s.isActive ? "Aktif" : "Nonaktif"}
                        </Badge>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-baseline justify-between text-xs">
                          <span className="font-heading text-base font-bold text-primary tabular-nums">
                            {s.hadirTerdaftar} / {s.totalPeserta}
                          </span>
                          <span className="font-bold text-brand-green-text tabular-nums">
                            {s.persen}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white">
                          <div
                            className="h-full rounded-full bg-brand-green"
                            style={{ width: `${s.persen}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-ink-muted tabular-nums">
                        <span>Total check-in: {s.totalHadir}</span>
                        {s.walkIn > 0 && (
                          <span className="font-semibold text-brand-gold-text">
                            +{s.walkIn} walk-in
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Daftar Peserta Hadir vs Belum Hadir */}
          <Card className="overflow-hidden rounded-2xl border-line bg-white shadow-2xs">
            <CardHeader className="flex flex-col gap-3 border-b border-line pb-3.5 lg:flex-row lg:items-center lg:justify-between">
              <CardTitle className="flex items-center gap-2 font-heading text-base font-bold text-primary">
                <Users className="size-4 text-brand-green-text" aria-hidden="true" />
                Daftar Peserta ({detail.participants.length})
              </CardTitle>

              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                <div
                  role="group"
                  aria-label="Filter status kehadiran peserta"
                  className="inline-flex rounded-xl border border-line bg-surface p-1"
                >
                  <button
                    type="button"
                    onClick={() => setParticipantMode("hadir")}
                    className={cn(
                      "inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                      participantMode === "hadir"
                        ? "bg-primary text-white"
                        : "text-ink-muted hover:text-primary"
                    )}
                  >
                    <UserCheck className="size-3.5" aria-hidden="true" />
                    Sudah Hadir ({participantStats.hadirTotal})
                  </button>
                  <button
                    type="button"
                    onClick={() => setParticipantMode("belum")}
                    className={cn(
                      "inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                      participantMode === "belum"
                        ? "bg-primary text-white"
                        : "text-ink-muted hover:text-primary"
                    )}
                  >
                    <UserX className="size-3.5" aria-hidden="true" />
                    Belum Hadir ({participantStats.belumTotal})
                  </button>
                </div>

                {detail.sessions.length > 0 && (
                  <Select
                    value={selectedSessionId}
                    onValueChange={(v) => setSelectedSessionId(v ?? "all")}
                  >
                    <SelectTrigger className="h-10 min-w-[190px] rounded-xl border-line bg-white text-xs font-medium">
                      <SelectValue placeholder="Semua Sesi" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Semua Sesi</SelectItem>
                      {detail.sessions.map((s) => (
                        <SelectItem key={s.id} value={String(s.id)}>
                          Hari {s.hari} — {s.nama}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}

                <div className="relative w-full sm:w-56">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-ink-muted"
                    aria-hidden="true"
                  />
                  <Input
                    value={participantSearch}
                    onChange={(e) => setParticipantSearch(e.target.value)}
                    placeholder="Cari nama peserta..."
                    aria-label="Cari peserta daerah"
                    className="h-10 rounded-xl border-line bg-surface pl-8 text-xs"
                  />
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-0">
              {participantStats.list.length === 0 ? (
                <div className="py-10 text-center text-xs text-ink-muted">
                  Tidak ada peserta pada filter ini.
                </div>
              ) : (
                <Table>
                  <TableHeader className="bg-surface">
                    <TableRow className="border-line hover:bg-surface">
                      <TableHead className="text-xs font-bold text-ink-muted">Nama Peserta</TableHead>
                      <TableHead className="hidden text-xs font-bold text-ink-muted sm:table-cell">
                        Jabatan / Asal
                      </TableHead>
                      <TableHead className="text-xs font-bold text-ink-muted">Sesi Hadir</TableHead>
                      <TableHead className="text-right text-xs font-bold text-ink-muted">
                        Check-in Terakhir
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {participantStats.list.map((p) => (
                      <TableRow key={p.id} className="border-line hover:bg-surface/60">
                        <TableCell>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-primary">{p.nama}</span>
                            {p.keteranganKehadiran && (
                              <Badge
                                variant="outline"
                                className={cn(
                                  "text-[10px] font-semibold capitalize",
                                  p.keteranganKehadiran === "online"
                                    ? "border-brand-gold/40 bg-gold-50 text-brand-gold-text"
                                    : "border-brand-green/30 bg-green-100/60 text-brand-green-deep"
                                )}
                              >
                                {p.keteranganKehadiran}
                              </Badge>
                            )}
                          </div>
                          <p className="text-[11px] text-ink-muted sm:hidden">
                            {p.jabatan || p.perwakilanDaerah}
                          </p>
                        </TableCell>
                        <TableCell className="hidden text-xs text-ink-muted sm:table-cell">
                          {p.jabatan ? `${p.jabatan} • ` : ""}
                          {p.perwakilanDaerah}
                        </TableCell>
                        <TableCell>
                          {p.attendedSessionIds.length === 0 ? (
                            <span className="text-xs text-ink-muted">0 sesi</span>
                          ) : (
                            <div className="flex flex-wrap gap-1">
                              {p.attendedSessionIds.slice(0, 3).map((sid) => {
                                const sess = sessionMap.get(sid);
                                return (
                                  <Badge
                                    key={sid}
                                    variant="outline"
                                    className="border-brand-green/30 bg-green-100/60 text-[10px] font-semibold text-brand-green-deep"
                                  >
                                    {sess ? `H${sess.hari}: ${sess.nama}` : `Sesi ${sid}`}
                                  </Badge>
                                );
                              })}
                              {p.attendedSessionIds.length > 3 && (
                                <Badge
                                  variant="outline"
                                  className="border-line bg-surface text-[10px] text-ink-muted"
                                >
                                  +{p.attendedSessionIds.length - 3}
                                </Badge>
                              )}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-right font-mono text-[11px] text-ink-muted tabular-nums">
                          {formatShortWib(p.lastCheckedInAt)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ================= TAB 2: GALERI ================= */}
        <TabsContent value="galeri" className="space-y-5">
          <div className="space-y-3">
            <h2 className="font-heading text-base font-bold text-primary">
              Album Kegiatan ({detail.albums.length})
            </h2>
            {detail.albums.length === 0 ? (
              <Card className="rounded-2xl border-line bg-white shadow-2xs">
                <CardContent className="py-10 text-center text-xs text-ink-muted">
                  Daerah ini belum mengunggah album foto kegiatan.
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {detail.albums.map((album) => (
                  <Card
                    key={album.id}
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
                      <span className="absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-full bg-black/65 px-2.5 py-0.5 text-[11px] font-semibold text-white tabular-nums">
                        <Camera className="size-3" aria-hidden="true" />
                        {album.jumlahFoto} foto
                      </span>
                    </div>
                    <CardContent className="flex flex-1 flex-col justify-between gap-3 p-4">
                      <div className="space-y-1.5">
                        <h3 className="font-heading text-sm font-bold text-primary">
                          {album.judul}
                        </h3>
                        <p className="text-[11px] text-ink-muted">
                          {album.tanggal} &bull; {album.lokasi}
                        </p>
                        {album.deskripsi && (
                          <p className="text-xs text-ink-muted">{album.deskripsi}</p>
                        )}
                      </div>
                      <div className="border-t border-line/70 pt-3 text-right">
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
                          <span className="text-[11px] text-ink-muted">Belum ada tautan Drive</span>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-3">
            <h2 className="font-heading text-base font-bold text-primary">
              Foto Kontributor Peserta ({detail.contributions.length})
            </h2>
            {detail.contributions.length === 0 ? (
              <Card className="rounded-2xl border-line bg-white shadow-2xs">
                <CardContent className="py-10 text-center text-xs text-ink-muted">
                  Belum ada foto kiriman peserta di daerah ini.
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {detail.contributions.map((photo) => (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => setLightboxPhoto(photo)}
                    className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-line bg-white text-left shadow-2xs transition-colors hover:border-ring"
                  >
                    <div className="relative aspect-square w-full bg-surface">
                      <Image
                        src={photo.imageUrl}
                        alt={`Foto oleh ${photo.uploaderName}`}
                        fill
                        sizes="(min-width: 1280px) 220px, (min-width: 640px) 33vw, 50vw"
                        className="object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    </div>
                    <div className="space-y-0.5 p-2.5">
                      <p className="truncate text-xs font-semibold text-primary">
                        {photo.uploaderName}
                      </p>
                      <p className="truncate text-[11px] text-ink-muted">
                        {formatShortWib(photo.createdAt)}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </TabsContent>

        {/* ================= TAB 3: MATERI ================= */}
        <TabsContent value="materi">
          {detail.materials.length === 0 ? (
            <Card className="rounded-2xl border-line bg-white shadow-2xs">
              <CardContent className="py-12 text-center text-xs text-ink-muted">
                Daerah ini belum mengunggah materi presentasi.
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {detail.materials.map((m) => (
                <Card key={m.id} className="rounded-2xl border-line bg-white shadow-2xs">
                  <CardContent className="flex h-full flex-col justify-between gap-3 p-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-brand-green-text">
                          {m.sesi}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <Badge
                            variant="outline"
                            className={cn(
                              "text-[10px] font-bold",
                              m.format === "PPTX"
                                ? "border-brand-gold/45 bg-gold-50 text-brand-gold-text"
                                : "border-brand-green/35 bg-green-100/50 text-primary"
                            )}
                          >
                            {m.format}
                          </Badge>
                          {m.ukuran && (
                            <span className="text-[11px] text-ink-muted tabular-nums">
                              {m.ukuran}
                            </span>
                          )}
                        </div>
                      </div>
                      <h3 className="font-heading text-sm font-bold text-primary">{m.judul}</h3>
                      <p className="text-xs font-medium text-ink">
                        {m.pemateri}
                        {m.jabatan ? ` — ${m.jabatan}` : ""}
                      </p>
                      <p className="text-[11px] text-ink-muted">
                        {m.tanggal}
                        {m.waktu ? ` • ${m.waktu}` : ""}
                      </p>
                      {m.deskripsi && (
                        <p className="text-xs text-ink-muted">{m.deskripsi}</p>
                      )}
                    </div>
                    <div className="border-t border-line/70 pt-3 text-right">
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

        {/* ================= TAB 4: NOTULA ================= */}
        <TabsContent value="notula" className="space-y-5">
          {detail.highlights.length > 0 && (
            <div className="rounded-2xl bg-brand-green-deep p-5 text-white shadow-sm">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-gold-soft/15 px-3 py-1 text-[11px] font-semibold tracking-wider text-brand-gold-soft ring-1 ring-brand-gold-soft/45">
                <Sparkles className="size-3.5" aria-hidden="true" />
                KEPUTUSAN KUNCI
              </span>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                {detail.highlights.map((h) => (
                  <div
                    key={h.id}
                    className="rounded-xl bg-white/10 p-3.5 ring-1 ring-white/10"
                  >
                    <p className="font-heading text-2xl font-bold text-brand-gold-soft tabular-nums">
                      {h.nilai}
                    </p>
                    <p className="mt-1 text-xs text-white/85">{h.label}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {detail.minutes.length === 0 ? (
            <Card className="rounded-2xl border-line bg-white shadow-2xs">
              <CardContent className="py-12 text-center text-xs text-ink-muted">
                Daerah ini belum mengisi notula rapat.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {detail.minutes.map((n) => (
                <Card key={n.id} className="rounded-2xl border-line bg-white shadow-2xs">
                  <CardContent className="space-y-4 p-5">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="space-y-1.5">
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
                        <h3 className="font-heading text-lg font-bold text-primary">
                          {n.judul}
                        </h3>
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
                            {n.jumlahPeserta} peserta
                          </span>
                        </div>
                      </div>

                      {n.driveUrl && (
                        <a
                          href={n.driveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-semibold text-white transition-colors hover:bg-brand-green-deep"
                        >
                          <span>Dokumen Drive</span>
                          <ExternalLink className="size-3.5" aria-hidden="true" />
                        </a>
                      )}
                    </div>

                    {n.sesi.length === 0 ? (
                      <p className="rounded-xl bg-surface p-4 text-xs text-ink-muted">
                        Belum ada rincian sesi pada notula ini.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {n.sesi.map((s, idx) => (
                          <div
                            key={`${s.tema}-${idx}`}
                            className="space-y-1.5 rounded-xl border border-line bg-surface p-3.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-heading text-sm font-bold text-primary">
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
                  Foto Kontributor — {tenant.nama}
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
    </div>
  );
}
