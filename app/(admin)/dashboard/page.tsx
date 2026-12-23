import { Suspense } from "react";
import { AdminPage } from "@/components/motion/admin-motion";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAdminContext } from "@/lib/auth/admin-context";
import { tenantDisplayPath } from "@/lib/tenant";
import { getNationalMonitoringData } from "@/lib/monitoring-daerah-server";
import {
  NationalMonitoringChart,
  type NationalChartRow,
} from "@/components/admin/national-monitoring-chart";
import type { NationalMonitoringOverview } from "@/lib/monitoring-daerah";
import {
  DashboardStatCards,
  SessionBarChart,
  CompositionGauge,
  ActiveSessionCard,
  RecentAttendancesCard,
  QuickAccessCard,
  NationalRegionStatsCard,
  LiveWibClock,
  type RecentAttendanceItem,
  type NationalRegionStatRow,
} from "@/components/admin/dashboard-widgets";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { formatToWibDateTime } from "@/lib/csv";
import { Clock, Activity, Monitor, Globe, Building2, ScanLine, BarChart3 } from "lucide-react";

function DashboardSkeleton() {
  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-3.5 w-36 rounded-md" />
          <Skeleton className="h-8 w-56 rounded-lg" />
          <Skeleton className="h-4 w-72 rounded-md" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-10 w-36 rounded-xl" />
          <Skeleton className="h-10 w-36 rounded-xl" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-32 rounded-2xl sm:h-36" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-5">
          <Skeleton className="h-[340px] rounded-2xl" />
          <Skeleton className="h-[320px] rounded-2xl" />
        </div>
        <div className="space-y-5">
          <Skeleton className="h-[240px] rounded-2xl" />
          <Skeleton className="h-[260px] rounded-2xl" />
          <Skeleton className="h-[190px] rounded-2xl" />
        </div>
      </div>
    </div>
  );
}

function toChartRows(overview: NationalMonitoringOverview): NationalChartRow[] {
  return overview.regions
    .filter((r) => !r.isPusat)
    .map((r) => ({
      id: r.id,
      slug: r.slug,
      nama: r.nama,
      pesertaTotal: r.pesertaTotal,
      pesertaHadirUnik: r.pesertaHadirUnik,
      kehadiranPct: r.kehadiranPct,
      albumCount: r.albumCount,
      albumPhotoSum: r.albumPhotoSum,
      contributionCount: r.contributionCount,
      materiCount: r.materiCount,
      notulaCount: r.notulaCount,
      notulaFinalCount: r.notulaFinalCount,
      completenessScore: r.completenessScore,
    }));
}

async function DashboardContent() {
  await connection();
  const ctx = await getAdminContext({ allowAllScope: true });
  if (!ctx) redirect("/login");

  const db = createAdminClient();

  if (ctx.isAllScope) {
    const [sessRes, guestsRes, membershipsRes, attendancesRes, monitoring] = await Promise.all([
      db.from("sessions").select("id, tenant_id, is_active"),
      db.from("profiles").select("id, tenant_id, role").not("nama", "is", null),
      db
        .from("user_tenant_memberships")
        .select("user_id, tenant_id, profiles!inner(id, nama)")
        .not("profiles.nama", "is", null),
      db
        .from("attendances")
        .select("id, tenant_id, session_id, nama, perwakilan_daerah, is_walk_in, checked_in_at")
        .order("checked_in_at", { ascending: false }),
      getNationalMonitoringData(ctx.allTenants),
    ]);

    const rawSessions = sessRes.data || [];
    const rawGuests = guestsRes.data || [];
    const rawAttendances = attendancesRes.data || [];

    const chartRows = toChartRows(monitoring);

    const tenantById = new Map(ctx.allTenants.map((t) => [t.id, t]));
    const guestCountByTenant = new Map<string, number>();
    if (!membershipsRes.error && Array.isArray(membershipsRes.data)) {
      for (const m of membershipsRes.data) {
        const tid = m.tenant_id as string;
        guestCountByTenant.set(tid, (guestCountByTenant.get(tid) ?? 0) + 1);
      }
    } else {
      for (const g of rawGuests) {
        const tid = g.tenant_id as string;
        guestCountByTenant.set(tid, (guestCountByTenant.get(tid) ?? 0) + 1);
      }
    }

    const sessionCountByTenant = new Map<string, { total: number; active: number }>();
    for (const s of rawSessions) {
      const tid = s.tenant_id as string;
      const cur = sessionCountByTenant.get(tid) ?? { total: 0, active: 0 };
      cur.total += 1;
      if (s.is_active !== false) cur.active += 1;
      sessionCountByTenant.set(tid, cur);
    }

    const attStatsByTenant = new Map<string, { count: number; lastAt: string | null }>();
    for (const a of rawAttendances) {
      const tid = a.tenant_id as string;
      const cur = attStatsByTenant.get(tid) ?? { count: 0, lastAt: null };
      cur.count += 1;
      if (!cur.lastAt) cur.lastAt = a.checked_in_at as string;
      attStatsByTenant.set(tid, cur);
    }

    const walkInCount = rawAttendances.filter((a) => a.is_walk_in).length;
    const activeSessionsCount = rawSessions.filter((s) => s.is_active !== false).length;
    const recentAttendances = rawAttendances.slice(0, 8);
    const daerahCount = ctx.allTenants.filter((t) => !t.isPusat).length;

    const regionTimeFmt = new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });

    const regionRows: NationalRegionStatRow[] = ctx.allTenants.map((t) => {
      const guests = guestCountByTenant.get(t.id) ?? 0;
      const sess = sessionCountByTenant.get(t.id) ?? { total: 0, active: 0 };
      const att = attStatsByTenant.get(t.id) ?? { count: 0, lastAt: null };
      let lastAtLabel = "Belum ada";
      if (att.lastAt) {
        const d = new Date(att.lastAt);
        lastAtLabel = Number.isNaN(d.getTime())
          ? formatToWibDateTime(att.lastAt)
          : `${regionTimeFmt.format(d).replace(/\./g, ":")} WIB`;
      }
      return {
        id: t.id,
        slug: t.slug,
        nama: t.nama,
        isPusat: t.isPusat,
        isActive: t.isActive,
        guests,
        sessionsActive: sess.active,
        sessionsTotal: sess.total,
        attendances: att.count,
        lastAtLabel,
      };
    });

    return (
      <AdminPage className="space-y-5">
        <div className="flex flex-col gap-3.5 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-brand-gold/40 bg-gold-50 px-3 py-1 text-[11px] font-semibold text-brand-gold-text">
              <Globe className="size-3.5" aria-hidden="true" />
              <span className="sm:hidden">Pantauan Nasional &bull; {ctx.allTenants.length} Wilayah</span>
              <span className="hidden sm:inline">
                Pantauan Nasional (Pusat + {daerahCount} Daerah)
              </span>
            </div>
            <h1 className="font-heading text-2xl font-bold text-primary sm:text-[28px]">
              Dashboard Nasional
            </h1>
            <p className="hidden text-sm text-ink-muted sm:block">
              Ringkasan statistik peserta, sesi rapat, dan histori absensi seluruh wilayah BMH.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/monitoring-daerah"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-line bg-white px-4 text-xs font-semibold text-primary shadow-2xs transition-colors hover:border-ring hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-[42px]"
            >
              <BarChart3 className="size-4 text-brand-green-text" aria-hidden="true" />
              <span>Monitoring Daerah</span>
            </Link>
            <Link
              href="/kelola-daerah"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-brand-green-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-[42px]"
            >
              <Building2 className="size-4" aria-hidden="true" />
              <span>Kelola Daerah &amp; Admin</span>
            </Link>
          </div>
        </div>

        <DashboardStatCards
          mode="national"
          wilayahCount={ctx.allTenants.length}
          totalGuests={rawGuests.length}
          totalAttendances={rawAttendances.length}
          walkInCount={walkInCount}
          activeSessionsCount={activeSessionsCount}
          sessionsCount={rawSessions.length}
        />

        <NationalMonitoringChart rows={chartRows} />

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start">
          <NationalRegionStatsCard rows={regionRows} />

          <Card className="rounded-2xl border-line bg-white shadow-2xs">
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <CardTitle className="flex items-center gap-2 font-heading text-base font-bold text-primary">
                <Activity className="size-4 text-brand-green-text" aria-hidden="true" />
                <span className="sm:hidden">Presensi Lintas Daerah</span>
                <span className="hidden sm:inline">Presensi Terbaru Lintas Daerah</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              {recentAttendances.length === 0 ? (
                <div className="py-8 text-center text-xs text-ink-muted">
                  <Clock className="mx-auto mb-2 size-7 text-ink-muted/40" aria-hidden="true" />
                  Belum ada aktivitas presensi yang masuk.
                </div>
              ) : (
                <div className="divide-y divide-line/60">
                  {recentAttendances.map((item) => {
                    const t = tenantById.get(item.tenant_id as string);
                    const d = new Date(item.checked_in_at);
                    const shortT = Number.isNaN(d.getTime())
                      ? formatToWibDateTime(item.checked_in_at)
                      : regionTimeFmt.format(d).replace(/\./g, ":");

                    return (
                      <div key={item.id} className="space-y-1 py-3 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-bold text-primary">{item.nama}</span>
                          <Badge className="hidden shrink-0 border-brand-green/25 bg-green-100/60 text-[10px] font-semibold text-brand-green-deep sm:inline-flex">
                            {t?.nama ?? "Daerah"}
                          </Badge>
                          <span className="shrink-0 font-mono text-[11px] text-ink-muted tabular-nums sm:hidden">
                            {shortT}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[11px] text-ink-muted">
                          <span className="truncate sm:hidden">{t?.nama ?? item.perwakilan_daerah}</span>
                          <span className="hidden truncate sm:inline">{item.perwakilan_daerah}</span>
                          <span className="hidden shrink-0 font-mono tabular-nums sm:inline">
                            {shortT} WIB
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </AdminPage>
    );
  }

  // Mode 1 tenant aktif (BMH Pusat atau 1 daerah spesifik)
  const activeTenant = ctx.activeTenant ?? ctx.ownTenant;
  const tenantId = activeTenant.id;

  const showRegionChart = ctx.isSuperAdmin && activeTenant.isPusat;
  const [sessRes, guestsRes, attendancesRes, regionChartRows] = await Promise.all([
    db
      .from("sessions")
      .select("id, slug, nama, tanggal, hari, is_active")
      .eq("tenant_id", tenantId)
      .order("hari", { ascending: true })
      .order("id", { ascending: true }),
    db
      .from("user_tenant_memberships")
      .select("profiles!inner(id, nama, perwakilan_daerah)")
      .eq("tenant_id", tenantId)
      .not("profiles.nama", "is", null),
    db
      .from("attendances")
      .select("id, session_id, guest_id, nama, perwakilan_daerah, is_walk_in, checked_in_at")
      .eq("tenant_id", tenantId)
      .order("checked_in_at", { ascending: false }),
    showRegionChart
      ? getNationalMonitoringData(ctx.allTenants).then(toChartRows)
      : Promise.resolve<NationalChartRow[]>([]),
  ]);

  const rawSessions = sessRes.data || [];
  const rawGuests = (guestsRes.data || [])
    .map((m) => {
      const raw = (m as { profiles?: unknown }).profiles;
      return (Array.isArray(raw) ? raw[0] : raw) as { id: string; nama: string; perwakilan_daerah: string | null } | null;
    })
    .filter((g): g is { id: string; nama: string; perwakilan_daerah: string | null } => Boolean(g));
  const rawAttendances = attendancesRes.data || [];

  const sessions = rawSessions.map((s) => ({
    id: s.id,
    nama: s.nama,
    hari: s.hari ?? (s.id <= 3 ? 1 : s.id <= 6 ? 2 : 3),
    isActive: s.is_active !== false,
  }));

  const sessionNameMap = new Map<number, string>(
    sessions.map((s) => [s.id, s.nama])
  );

  const attendancesCountBySession = rawAttendances.reduce(
    (acc, a) => {
      acc[a.session_id] = (acc[a.session_id] || 0) + 1;
      return acc;
    },
    {} as Record<number, number>
  );

  const totalGuests = rawGuests.length;
  const totalAttendances = rawAttendances.length;
  const registeredCount = rawAttendances.filter((a) => !a.is_walk_in).length;
  const walkInCount = rawAttendances.filter((a) => a.is_walk_in).length;
  const activeSessionsCount = rawSessions.filter((s) => s.is_active !== false).length;
  const uniqueDaerahCount = new Set(
    rawGuests.map((g) => g.perwakilan_daerah).filter(Boolean)
  ).size;

  const activeRaw = rawSessions.find((s) => s.is_active !== false);
  const activeSession = activeRaw
    ? {
        id: activeRaw.id,
        nama: activeRaw.nama,
        hari: activeRaw.hari ?? (activeRaw.id <= 3 ? 1 : activeRaw.id <= 6 ? 2 : 3),
      }
    : null;

  const activeSessionCount = activeSession
    ? attendancesCountBySession[activeSession.id] || 0
    : 0;
  const activeSessionLabel = activeSession
    ? `Hari ${activeSession.hari} • ${activeSession.nama}`
    : "Belum ada sesi aktif";

  const timeFormatter = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  const recentAttendances: RecentAttendanceItem[] = rawAttendances.slice(0, 20).map((item) => {
    const sName = sessionNameMap.get(item.session_id) || `Sesi ${item.session_id}`;
    const d = new Date(item.checked_in_at);
    const shortTime = Number.isNaN(d.getTime())
      ? formatToWibDateTime(item.checked_in_at)
      : timeFormatter.format(d).replace(/\./g, ":");

    return {
      id: String(item.id),
      nama: item.nama,
      perwakilan_daerah: item.perwakilan_daerah || "Tanpa asal daerah",
      sessionName: sName,
      is_walk_in: Boolean(item.is_walk_in),
      wibTime: `${shortTime} WIB`,
      shortTime,
    };
  });

  const displayUrl = tenantDisplayPath(activeTenant.slug, "display");
  const currentDay = activeSession?.hari ?? sessions[0]?.hari ?? 1;

  return (
    <AdminPage className="space-y-4 sm:space-y-5">
      {/* Page Header Responsif */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0 space-y-1">
          <p className="text-[11px] font-bold tracking-wider text-brand-green-text uppercase">
            {activeTenant.nama} &bull; Hari ke-{currentDay}
          </p>
          <h1 className="font-heading text-2xl font-bold text-primary sm:text-[28px]">
            Dashboard Analitik
          </h1>
          <p className="text-xs text-ink-muted sm:hidden">
            <LiveWibClock variant="inline" /> &bull; Pantauan realtime
          </p>
          <p className="hidden text-sm text-ink-muted sm:block">
            Pantau kehadiran peserta {activeTenant.nama} secara realtime dengan hierarki aksi yang jelas.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-2.5 lg:shrink-0 lg:flex-nowrap">
          <div className="hidden xl:block">
            <LiveWibClock variant="pill" />
          </div>
          <Link
            href="/scan-absen"
            className="order-2 inline-flex h-10 min-w-0 items-center justify-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-brand-green-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-[42px] sm:gap-2 sm:px-4"
          >
            <ScanLine className="size-4" aria-hidden="true" />
            <span>Scan QR Absensi</span>
          </Link>
          <Link
            href={displayUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="order-1 inline-flex h-10 min-w-0 items-center justify-center gap-1.5 rounded-xl border border-line bg-white px-3 text-xs font-semibold text-primary shadow-2xs transition-colors hover:border-ring hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-[42px] sm:gap-2 sm:px-4"
          >
            <Monitor className="size-4 text-brand-green-text" aria-hidden="true" />
            <span>Buka Videotron</span>
          </Link>
        </div>
      </div>

      {/* Strip 4 KPI Cards (2x2 di Mobile, 4 Kolom di Desktop) */}
      <DashboardStatCards
        totalGuests={totalGuests}
        totalAttendances={totalAttendances}
        walkInCount={walkInCount}
        activeSessionsCount={activeSessionsCount}
        sessionsCount={sessions.length}
        uniqueDaerahCount={uniqueDaerahCount}
        activeSessionLabel={activeSessionLabel}
      />

      {showRegionChart && <NationalMonitoringChart rows={regionChartRows} />}

      {/* Sesi Berlangsung di Mobile (< xl) */}
      <div className="xl:hidden">
        <ActiveSessionCard
          activeSession={activeSession}
          activeSessionCount={activeSessionCount}
          totalGuests={totalGuests}
        />
      </div>

      {/* Grid Utama Asimetris (Desktop: Kiri Grafik+List, Kanan Sesi+Gauge+Akses Cepat) */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start">
        <div className="min-w-0 space-y-5">
          <SessionBarChart
            sessions={sessions}
            attendancesCountBySession={attendancesCountBySession}
          />
          <RecentAttendancesCard items={recentAttendances} />
        </div>

        <div className="min-w-0 space-y-5">
          <div className="hidden xl:block">
            <ActiveSessionCard
              activeSession={activeSession}
              activeSessionCount={activeSessionCount}
              totalGuests={totalGuests}
            />
          </div>
          <CompositionGauge
            registeredCount={registeredCount}
            walkInCount={walkInCount}
          />
          <QuickAccessCard isSuperAdmin={ctx.isSuperAdmin} />
        </div>
      </div>
    </AdminPage>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardContent />
    </Suspense>
  );
}
