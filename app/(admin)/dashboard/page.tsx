import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAdminContext } from "@/lib/auth/admin-context";
import { tenantDisplayPath } from "@/lib/tenant";
import {
  DashboardStatCards,
  SessionBarChart,
  CompositionGauge,
  NextSessionCard,
  SessionTracker,
} from "@/components/admin/dashboard-widgets";
import { EnterTenantButton } from "@/components/admin/enter-tenant-button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatToWibDateTime } from "@/lib/csv";
import { Clock, Activity, ArrowRight, QrCode, Monitor, Theater, Globe, Building2 } from "lucide-react";

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-36 rounded-2xl" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          <Skeleton className="h-[360px] rounded-3xl" />
          <Skeleton className="h-[320px] rounded-3xl" />
        </div>
        <div className="space-y-6">
          <Skeleton className="h-[200px] rounded-3xl" />
          <Skeleton className="h-[300px] rounded-3xl" />
          <Skeleton className="h-[180px] rounded-3xl" />
        </div>
      </div>
    </div>
  );
}

async function DashboardContent() {
  await connection();
  const ctx = await getAdminContext({ allowAllScope: true });
  if (!ctx) redirect("/admin/login?error=forbidden");

  const db = createAdminClient();

  if (ctx.isAllScope) {
    const [sessRes, guestsRes, attendancesRes] = await Promise.all([
      db.from("sessions").select("id, tenant_id, is_active"),
      db.from("profiles").select("id, tenant_id, role").not("nama", "is", null),
      db
        .from("attendances")
        .select("id, tenant_id, session_id, nama, perwakilan_daerah, is_walk_in, checked_in_at")
        .order("checked_in_at", { ascending: false }),
    ]);

    const rawSessions = sessRes.data || [];
    const rawGuests = guestsRes.data || [];
    const rawAttendances = attendancesRes.data || [];

    const tenantById = new Map(ctx.allTenants.map((t) => [t.id, t]));
    const guestCountByTenant = new Map<string, number>();
    for (const g of rawGuests) {
      const tid = g.tenant_id as string;
      guestCountByTenant.set(tid, (guestCountByTenant.get(tid) ?? 0) + 1);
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

    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-brand-gold/40 bg-gold-50 px-3 py-0.5 text-[11px] font-semibold text-brand-gold-text">
              <Globe className="size-3.5" />
              Pantauan Nasional (Pusat + {ctx.allTenants.filter((t) => !t.isPusat).length} Daerah)
            </div>
            <h1 className="font-heading text-3xl font-bold text-primary">Dashboard Nasional</h1>
            <p className="text-sm text-ink-muted">
              Ringkasan statistik peserta, sesi rapat, dan histori absensi seluruh wilayah BMH.
            </p>
          </div>
          <Link
            href="/kelola-daerah"
            className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-brand-green-deep"
          >
            <Building2 className="size-4" />
            Kelola Daerah &amp; Admin
          </Link>
        </div>

        <DashboardStatCards
          totalGuests={rawGuests.length}
          totalAttendances={rawAttendances.length}
          walkInCount={walkInCount}
          activeSessionsCount={activeSessionsCount}
          sessionsCount={rawSessions.length}
        />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
          <Card className="overflow-hidden rounded-3xl border-line bg-white shadow-sm">
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2 font-heading text-base font-bold text-primary">
                <Building2 className="h-4 w-4 text-brand-green-text" />
                Statistik Per Wilayah
              </CardTitle>
              <Link
                href="/rekap-kehadiran"
                className="flex items-center gap-1 text-xs font-semibold text-primary hover:text-brand-green-text"
              >
                Rekap Gabungan
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-secondary/40 hover:bg-secondary/40">
                    <TableHead>Wilayah</TableHead>
                    <TableHead>Peserta</TableHead>
                    <TableHead>Sesi</TableHead>
                    <TableHead>Absensi</TableHead>
                    <TableHead>Aktivitas Terakhir</TableHead>
                    <TableHead className="text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {ctx.allTenants.map((t) => {
                    const guests = guestCountByTenant.get(t.id) ?? 0;
                    const sess = sessionCountByTenant.get(t.id) ?? { total: 0, active: 0 };
                    const att = attStatsByTenant.get(t.id) ?? { count: 0, lastAt: null };
                    return (
                      <TableRow key={t.id}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-ink">{t.nama}</span>
                            {t.isPusat && (
                              <Badge className="border-brand-gold/40 bg-gold-100 text-[10px] text-brand-gold-text">
                                Pusat
                              </Badge>
                            )}
                            {!t.isActive && (
                              <Badge variant="outline" className="border-red-200 text-[10px] text-red-600">
                                Nonaktif
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="tabular-nums">{guests}</TableCell>
                        <TableCell className="tabular-nums text-xs">
                          <span className="font-semibold text-primary">{sess.active}</span>
                          <span className="text-ink-muted">/{sess.total}</span>
                        </TableCell>
                        <TableCell className="font-semibold tabular-nums text-primary">{att.count}</TableCell>
                        <TableCell className="font-mono text-[11px] text-ink-muted">
                          {att.lastAt ? formatToWibDateTime(att.lastAt) : "Belum ada"}
                        </TableCell>
                        <TableCell className="text-right">
                          <EnterTenantButton slug={t.slug} nama={t.nama} />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card className="rounded-3xl border-line bg-white shadow-sm">
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2 font-heading text-base font-bold text-primary">
                <Activity className="h-4 w-4 text-brand-green-text" />
                Presensi Terbaru Lintas Daerah
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-1">
              {recentAttendances.length === 0 ? (
                <div className="py-8 text-center text-xs text-ink-muted">
                  <Clock className="mx-auto mb-2 h-8 w-8 text-ink-muted/40" />
                  Belum ada aktivitas presensi yang masuk.
                </div>
              ) : (
                <div className="divide-y divide-line/60">
                  {recentAttendances.map((item) => {
                    const t = tenantById.get(item.tenant_id as string);
                    return (
                      <div key={item.id} className="space-y-1 py-3 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-primary">{item.nama}</span>
                          <Badge className="border-brand-green/25 bg-green-50 text-[10px] font-semibold text-brand-green-deep">
                            {t?.nama ?? "Daerah"}
                          </Badge>
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-ink-muted">
                          <span className="truncate">{item.perwakilan_daerah}</span>
                          <span className="shrink-0 font-mono">{formatToWibDateTime(item.checked_in_at)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // Mode 1 tenant aktif (BMH Pusat atau 1 daerah spesifik)
  const activeTenant = ctx.activeTenant ?? ctx.ownTenant;
  const tenantId = activeTenant.id;

  const [sessRes, guestsRes, attendancesRes] = await Promise.all([
    db
      .from("sessions")
      .select("id, slug, nama, tanggal, hari, is_active")
      .eq("tenant_id", tenantId)
      .order("hari", { ascending: true })
      .order("id", { ascending: true }),
    db
      .from("profiles")
      .select("id, nama, perwakilan_daerah")
      .eq("tenant_id", tenantId)
      .not("nama", "is", null),
    db
      .from("attendances")
      .select("id, session_id, guest_id, nama, perwakilan_daerah, is_walk_in, checked_in_at")
      .eq("tenant_id", tenantId)
      .order("checked_in_at", { ascending: false }),
  ]);

  const rawSessions = sessRes.data || [];
  const rawGuests = guestsRes.data || [];
  const rawAttendances = attendancesRes.data || [];

  const sessions = rawSessions.map((s) => ({
    id: s.id,
    nama: s.nama,
    hari: s.hari ?? (s.id <= 3 ? 1 : s.id <= 6 ? 2 : 3),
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

  const activeRaw = rawSessions.find((s) => s.is_active !== false);
  const activeSession = activeRaw
    ? {
        id: activeRaw.id,
        nama: activeRaw.nama,
        hari: activeRaw.hari ?? (activeRaw.id <= 3 ? 1 : activeRaw.id <= 6 ? 2 : 3),
      }
    : null;

  const recentAttendances = rawAttendances.slice(0, 6);
  const displayUrl = tenantDisplayPath(activeTenant.slug, "display");
  const displayAbsenUrl = tenantDisplayPath(activeTenant.slug, "display-absen");

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="text-xs font-semibold tracking-wider text-brand-green-text uppercase">
            {activeTenant.nama}
          </p>
          <h1 className="font-heading text-3xl font-bold text-primary">
            Dashboard
          </h1>
          <p className="text-sm text-ink-muted">
            Pantau kehadiran peserta {activeTenant.nama} secara realtime.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/qr"
            className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-brand-green-deep"
          >
            <QrCode className="h-4 w-4" />
            Cetak QR Absen
          </Link>
          <Link
            href={displayUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-5 py-2.5 text-xs font-semibold text-primary shadow-sm transition-colors hover:border-ring"
          >
            <Monitor className="h-4 w-4 text-brand-green-text" />
            Buka Videotron
          </Link>
          <Link
            href={displayAbsenUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-5 py-2.5 text-xs font-semibold text-primary shadow-sm transition-colors hover:border-ring"
          >
            <Theater className="h-4 w-4 text-brand-green-text" />
            Videotron Aula
          </Link>
        </div>
      </div>

      <DashboardStatCards
        totalGuests={totalGuests}
        totalAttendances={totalAttendances}
        walkInCount={walkInCount}
        activeSessionsCount={activeSessionsCount}
        sessionsCount={sessions.length}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <div className="min-w-0 space-y-6">
          <SessionBarChart
            sessions={sessions}
            attendancesCountBySession={attendancesCountBySession}
          />

          <Card className="rounded-3xl border-line bg-white shadow-sm">
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2 font-heading text-base font-bold text-primary">
                <Activity className="h-4 w-4 text-brand-green-text" />
                Presensi Terkini
              </CardTitle>
              <Link
                href="/rekap-kehadiran"
                className="flex items-center gap-1 text-xs font-semibold text-primary transition-colors hover:text-brand-green-text"
              >
                Lihat Semua
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </CardHeader>
            <CardContent className="pt-1">
              {recentAttendances.length === 0 ? (
                <div className="py-8 text-center text-xs text-ink-muted">
                  <Clock className="mx-auto mb-2 h-8 w-8 text-ink-muted/40" />
                  Belum ada aktivitas presensi yang masuk.
                </div>
              ) : (
                <div className="divide-y divide-line/60">
                  {recentAttendances.map((item) => {
                    const sName =
                      sessionNameMap.get(item.session_id) ||
                      `Sesi ${item.session_id}`;
                    const wib = formatToWibDateTime(item.checked_in_at);
                    const initials = item.nama
                      .split(" ")
                      .slice(0, 2)
                      .map((w: string) => w[0])
                      .join("")
                      .toUpperCase();

                    return (
                      <div
                        key={item.id}
                        className="flex flex-col gap-2 py-3 text-xs sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-green-100 font-heading text-xs font-bold text-primary">
                            {initials}
                          </span>
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold text-primary">
                                {item.nama}
                              </span>
                              {item.is_walk_in ? (
                                <Badge className="border-gold-300 bg-gold-100 text-[10px] font-semibold text-brand-gold-text">
                                  Tamu Baru
                                </Badge>
                              ) : (
                                <Badge className="border-brand-green/30 bg-green-100 text-[10px] font-semibold text-brand-green-deep">
                                  Terdaftar
                                </Badge>
                              )}
                            </div>
                            <p className="truncate text-[11px] text-ink-muted">
                              {item.perwakilan_daerah} &bull;{" "}
                              <span className="font-medium text-primary">
                                {sName}
                              </span>
                            </p>
                          </div>
                        </div>

                        <div className="shrink-0 font-mono text-[11px] text-ink-muted sm:text-right">
                          {wib}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <NextSessionCard activeSession={activeSession} />
          <CompositionGauge
            registeredCount={registeredCount}
            walkInCount={walkInCount}
          />
          <SessionTracker />
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardContent />
    </Suspense>
  );
}
