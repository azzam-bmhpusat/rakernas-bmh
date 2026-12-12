"use client";

import { useState, useMemo, useTransition } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Search,
  Trash2,
  CheckCircle,
  UserCheck,
  UserPlus,
  Clock,
  MapPin,
  Calendar,
  Loader2,
  Award,
  AlertCircle,
  UserX,
} from "lucide-react";
import { formatToWibDateTime, type SessionInfo } from "@/lib/csv";
import { filterAbsentParticipants, filterAttendances } from "@/lib/attendance-export";
import { cn } from "cn";
import { RekapMenubar } from "@/components/admin/rekap-menubar";
import { deleteAttendanceAction } from "@/app/admin/actions";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

export interface AttendanceItem {
  id: string;
  session_id: number;
  guest_id?: string | null;
  nama: string;
  perwakilan_daerah: string;
  jabatan?: string | null;
  kategori?: string | null;
  is_walk_in: boolean;
  checked_in_at: string;
}

/** Akun role `peserta` (untuk daftar yang belum hadir). */
export interface ParticipantItem {
  id: string;
  nama: string;
  perwakilan_daerah: string;
  jabatan?: string | null;
  /** profiles.keterangan_kehadiran: "offline" | "online" | null. */
  keterangan_kehadiran?: string | null;
}

const KEHADIRAN_BADGE: Record<string, { label: string; className: string }> = {
  offline: { label: "Offline", className: "bg-green-100 text-brand-green-deep border-brand-green/30 hover:bg-green-100" },
  online: { label: "Online", className: "bg-gold-100 text-brand-gold-text border-brand-gold/40 hover:bg-gold-100" },
};

interface AttendanceRekapTableProps {
  attendances: AttendanceItem[];
  sessions: SessionInfo[];
  participants?: ParticipantItem[];
  tenantName?: string;
}

type RekapView = "hadir" | "belum";

const HARI_LABELS = ["Hari Pertama", "Hari Kedua", "Hari Ketiga"];
function getDayLabel(hari: number) {
  return HARI_LABELS[hari - 1] ?? `Hari ke-${hari}`;
}

const filterTriggerClassName = "w-full min-w-0 gap-2 rounded-xl border-line text-base lg:text-sm data-[size=default]:h-11 *:data-[slot=select-value]:min-w-0 *:data-[slot=select-value]:block";

const filterContentProps = {
  side: "bottom",
  align: "start",
  sideOffset: 4,
  alignItemWithTrigger: false,
  collisionAvoidance: { side: "none", align: "none", fallbackAxisSide: "none" },
} as const;

// Gaya dropdown filter yang seragam (Hari, Sesi, Daerah)
const filterContentClassName =
  "w-(--anchor-width) min-w-0 rounded-xl border border-line bg-popover p-1.5 shadow-lg ring-0 [&_[data-slot=select-scroll-up-button]]:rounded-t-lg [&_[data-slot=select-scroll-down-button]]:rounded-b-lg";
const filterGroupClassName = "p-0";
const filterItemClassName =
  "min-h-10 rounded-lg py-2 pr-9 pl-3 text-sm text-ink focus:bg-secondary focus:text-primary data-highlighted:bg-secondary data-highlighted:text-primary data-[selected]:font-semibold data-[selected]:text-primary [&_svg]:text-brand-green-text *:[span]:first:min-w-0 *:[span]:first:truncate *:[span]:first:block";
const filterNestedItemClassName = `${filterItemClassName} pl-5`;
const filterLabelClassName =
  "px-3 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-ink-muted";
const filterSeparatorClassName = "mx-1 my-1.5 bg-line";

export function AttendanceRekapTable({
  attendances,
  sessions,
  participants = [],
  tenantName = "BMH Pusat",
}: AttendanceRekapTableProps) {
  const router = useRouter();
  const [selectedDay, setSelectedDay] = useState<string>("all");
  const [selectedSessionId, setSelectedSessionId] = useState<string>("all");
  const [selectedDaerah, setSelectedDaerah] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [view, setView] = useState<RekapView>("hadir");
  const [selectedDelete, setSelectedDelete] = useState<AttendanceItem | null>(null);
  const [isDeleting, startDeleteTransition] = useTransition();

  // Daftar daerah unik untuk dropdown filter
  const uniqueDaerahList = useMemo(() => {
    const set = new Set<string>();
    attendances.forEach((a) => {
      if (a.perwakilan_daerah) set.add(a.perwakilan_daerah);
    });
    participants.forEach((p) => {
      if (p.perwakilan_daerah && p.perwakilan_daerah !== "-") set.add(p.perwakilan_daerah);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, "id"));
  }, [attendances, participants]);

  // Sesi map untuk lookup cepat nama sesi dan hari
  const sessionInfoMap = useMemo(() => {
    return new Map<number, { nama: string; hari: number }>(
      sessions.map((s) => [
        s.id,
        {
          nama: s.nama,
          hari: s.hari ?? (s.id <= 3 ? 1 : s.id <= 6 ? 2 : 3),
        },
      ])
    );
  }, [sessions]);

  // Hitung peringkat (rank) per sesi:
  // Urutkan per sesi dari yang tercepat (checked_in_at ascending).
  // 3 orang pertama dapat label "first" (🏅 3 Pertama).
  // 5 orang terakhir dapat label "last" (⏰ 5 Terakhir) - hanya jika belum masuk 3 pertama.
  const rankByAttendanceId = useMemo(() => {
    const result = new Map<string, "first" | "last">();

    // Kelompokkan kehadiran per session_id
    const grouped = new Map<number, AttendanceItem[]>();
    attendances.forEach((a) => {
      const list = grouped.get(a.session_id) || [];
      list.push(a);
      grouped.set(a.session_id, list);
    });

    grouped.forEach((sessionItems) => {
      // Urutkan dari yang pertama kali absen (earliest first)
      const sorted = [...sessionItems].sort(
        (a, b) =>
          new Date(a.checked_in_at).getTime() -
          new Date(b.checked_in_at).getTime()
      );

      const totalInSession = sorted.length;

      sorted.forEach((item, index) => {
        if (index < 3) {
          result.set(item.id, "first");
        } else if (index >= totalInSession - 5) {
          result.set(item.id, "last");
        }
      });
    });

    return result;
  }, [attendances]);

  // Daftar hari dinamis berdasarkan sesi yang ada (default minimal [1, 2, 3] bila kosong)
  const dayNumbers = useMemo(() => {
    const set = new Set<number>();
    for (const s of sessions) {
      set.add(s.hari ?? (s.id <= 3 ? 1 : s.id <= 6 ? 2 : 3));
    }
    return set.size > 0 ? Array.from(set).sort((a, b) => a - b) : [1, 2, 3];
  }, [sessions]);

  const dayFilterItems = useMemo(
    () => [
      { value: "all", label: "Semua Hari" },
      ...dayNumbers.map((d) => ({ value: String(d), label: getDayLabel(d) })),
    ],
    [dayNumbers]
  );

  // Sesi yang tersedia di dropdown sesi sesuai filter hari yang dipilih
  const availableSessions = useMemo(() => {
    if (selectedDay === "all") return sessions;
    const targetDay = Number(selectedDay);
    return sessions.filter(
      (s) => (s.hari ?? (s.id <= 3 ? 1 : s.id <= 6 ? 2 : 3)) === targetDay
    );
  }, [sessions, selectedDay]);

  const sessionOrderInDay = useMemo(() => {
    const map = new Map<number, number>();
    const perDay = new Map<number, number>();
    for (const s of sessions) {
      const d = s.hari ?? (s.id <= 3 ? 1 : s.id <= 6 ? 2 : 3);
      const ord = (perDay.get(d) ?? 0) + 1;
      perDay.set(d, ord);
      map.set(s.id, ord);
    }
    return map;
  }, [sessions]);

  const selectedDayLabel = dayFilterItems.find((item) => item.value === selectedDay)?.label ?? "Semua Hari";
  const allSessionsLabel = selectedDay === "all" ? "Semua Sesi" : `Semua Sesi ${selectedDayLabel}`;
  const sessionFilterItems = [
    { value: "all", label: allSessionsLabel },
    ...availableSessions.map((session) => ({
      value: String(session.id),
      label: `Sesi ${sessionOrderInDay.get(session.id) ?? session.id}: ${session.nama}`,
    })),
  ];
  const daerahFilterItems = [
    { value: "all", label: "Semua Daerah" },
    ...uniqueDaerahList.map((daerah) => ({ value: daerah, label: daerah })),
  ];
  const selectedSessionLabel = sessionFilterItems.find((item) => item.value === selectedSessionId)?.label ?? allSessionsLabel;
  const selectedDaerahLabel = daerahFilterItems.find((item) => item.value === selectedDaerah)?.label ?? "Semua Daerah";

  // Filter attendances (semantik sama dengan ekspor Excel "sesuai filter")
  const filteredAttendances = useMemo(
    () =>
      filterAttendances(attendances, sessions, {
        hari: selectedDay === "all" ? null : Number(selectedDay),
        sessionId: selectedSessionId === "all" ? null : Number(selectedSessionId),
        daerah: selectedDaerah === "all" ? null : selectedDaerah,
        q: search,
      }),
    [attendances, sessions, selectedDay, selectedSessionId, selectedDaerah, search]
  );

  // Peserta yang belum hadir pada Hari/Sesi terpilih (ikut filter daerah & pencarian)
  const absentParticipants = useMemo(
    () =>
      filterAbsentParticipants(participants, attendances, sessions, {
        hari: selectedDay === "all" ? null : Number(selectedDay),
        sessionId: selectedSessionId === "all" ? null : Number(selectedSessionId),
        daerah: selectedDaerah === "all" ? null : selectedDaerah,
        q: search,
      }),
    [participants, attendances, sessions, selectedDay, selectedSessionId, selectedDaerah, search]
  );

  // Metrik statistik
  const metrics = useMemo(() => {
    const total = filteredAttendances.length;
    const registered = filteredAttendances.filter((a) => !a.is_walk_in).length;
    const walkIn = filteredAttendances.filter((a) => a.is_walk_in).length;

    return { total, registered, walkIn, absent: absentParticipants.length };
  }, [filteredAttendances, absentParticipants]);

  // Handle hapus absensi (FR-18)
  const handleConfirmDelete = () => {
    if (!selectedDelete) return;

    startDeleteTransition(async () => {
      const res = await deleteAttendanceAction(selectedDelete.id);
      if (res.success) {
        toast.success(
          `Catatan kehadiran "${selectedDelete.nama}" berhasil dihapus.`
        );
        setSelectedDelete(null);
        router.refresh();
      } else {
        toast.error(res.error || "Gagal menghapus catatan kehadiran.");
      }
    });
  };

  return (
    <div className="space-y-5">
      {/* Page Header + Menubar Ekspor & Hapus */}
      <div className="flex flex-col gap-3.5 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1">
          <p className="text-[11px] font-bold tracking-wider text-brand-green-text uppercase">
            Absensi &bull; {tenantName}
          </p>
          <h1 className="font-heading text-2xl font-bold text-primary sm:text-[28px]">
            Rekap Kehadiran
          </h1>
          <p className="hidden text-sm text-ink-muted sm:block">
            Pantau presensi peserta per sesi, peringkat kehadiran, dan ekspor laporan Excel.
          </p>
        </div>

        <RekapMenubar
          sessions={sessions}
          filter={{ day: selectedDay, sessionId: selectedSessionId, daerah: selectedDaerah, search }}
          filteredCount={filteredAttendances.length}
        />
      </div>

      {/* Strip 4 KPI Cards (2x2 di Mobile, 4 Kolom di Desktop) */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <div className="flex items-center gap-3 rounded-2xl border border-line bg-white p-4 shadow-2xs sm:p-5">
          <div className="hidden size-11 shrink-0 items-center justify-center rounded-xl bg-green-100 text-primary sm:flex">
            <CheckCircle className="size-5 text-brand-green-text" aria-hidden="true" />
          </div>
          <div>
            <div className="font-heading text-2xl font-bold text-primary tabular-nums">
              {metrics.total}
            </div>
            <div className="text-xs text-ink-muted">Total Kehadiran</div>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-line bg-white p-4 shadow-2xs sm:p-5">
          <div className="hidden size-11 shrink-0 items-center justify-center rounded-xl bg-green-100/60 text-brand-green-text sm:flex">
            <UserCheck className="size-5" aria-hidden="true" />
          </div>
          <div>
            <div className="font-heading text-2xl font-bold text-brand-green-text tabular-nums">
              {metrics.registered}
            </div>
            <div className="text-xs text-ink-muted">Tamu Terdaftar</div>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-line bg-white p-4 shadow-2xs sm:p-5">
          <div className="hidden size-11 shrink-0 items-center justify-center rounded-xl bg-gold-50 text-brand-gold-text sm:flex">
            <UserPlus className="size-5" aria-hidden="true" />
          </div>
          <div>
            <div className="font-heading text-2xl font-bold text-brand-gold-text tabular-nums">
              {metrics.walkIn}
            </div>
            <div className="text-xs text-ink-muted">
              <span className="sm:hidden">Tamu Baru</span>
              <span className="hidden sm:inline">Tamu Baru (Walk-in)</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-line bg-white p-4 shadow-2xs sm:p-5">
          <div className="hidden size-11 shrink-0 items-center justify-center rounded-xl bg-red-50 text-danger sm:flex">
            <UserX className="size-5" aria-hidden="true" />
          </div>
          <div>
            <div className="font-heading text-2xl font-bold text-danger tabular-nums">
              {metrics.absent}
            </div>
            <div className="text-xs text-ink-muted">Belum Hadir</div>
          </div>
        </div>
      </div>

      {/* Unified Card: Tabs + Filter + Tabel Desktop */}
      <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-2xs">
        <div role="group" aria-label="Filter rekap kehadiran" className="space-y-3.5 p-4 lg:border-b lg:border-line">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div role="group" aria-label="Tampilan rekap" className="grid grid-cols-2 rounded-xl border border-line bg-surface p-1 sm:inline-flex">
              {([
                { value: "hadir", label: "Sudah Hadir", count: filteredAttendances.length },
                { value: "belum", label: "Peserta Belum Hadir", shortLabel: "Belum Hadir", count: absentParticipants.length },
              ] as const).map((tab) => (
                <button
                  key={tab.value}
                  type="button"
                  aria-pressed={view === tab.value}
                  onClick={() => setView(tab.value)}
                  className={cn(
                    "min-h-9 cursor-pointer rounded-lg px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:text-sm",
                    view === tab.value ? "bg-primary text-white" : "text-ink-muted hover:bg-secondary hover:text-primary"
                  )}
                >
                  {"shortLabel" in tab ? (
                    <>
                      <span className="sm:hidden">{tab.shortLabel}</span>
                      <span className="hidden sm:inline">{tab.label}</span>
                    </>
                  ) : (
                    tab.label
                  )}{" "}
                  <span className="tabular-nums opacity-85">({tab.count})</span>
                </button>
              ))}
            </div>

            <div className="relative min-w-0 sm:w-72">
              <Search className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
              <Input
                id="rekap-filter-search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama, daerah, atau jabatan..."
                className="h-10 rounded-xl border-line bg-surface pl-9 text-sm focus-visible:ring-ring"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_minmax(0,1fr)]">
            {/* Filter Hari */}
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="rekap-filter-hari" className="text-xs font-semibold text-ink-muted">Hari</Label>
              <Select
                items={dayFilterItems}
                value={selectedDay}
                onValueChange={(val) => {
                  setSelectedDay(val ?? "all");
                  setSelectedSessionId("all");
                }}
              >
                <SelectTrigger id="rekap-filter-hari" title={selectedDayLabel} className={filterTriggerClassName}>
                  <Calendar className="size-4 text-brand-green-text" aria-hidden="true" />
                  <SelectValue className="truncate" placeholder="Semua Hari" />
                </SelectTrigger>
                <SelectContent {...filterContentProps} className={`${filterContentClassName} max-h-[min(18rem,var(--available-height))]`}>
                  <SelectGroup className={filterGroupClassName}>
                    {dayFilterItems.map((item) => (
                      <SelectItem key={item.value} value={item.value} className={filterItemClassName}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            {/* Filter Sesi */}
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="rekap-filter-sesi" className="text-xs font-semibold text-ink-muted">Sesi</Label>
              <Select
                items={sessionFilterItems}
                value={selectedSessionId}
                onValueChange={(val) => setSelectedSessionId(val ?? "all")}
              >
                <SelectTrigger id="rekap-filter-sesi" title={selectedSessionLabel} className={filterTriggerClassName}>
                  <Clock className="size-4 text-brand-gold-text" aria-hidden="true" />
                  <SelectValue className="truncate" placeholder="Semua Sesi" />
                </SelectTrigger>
                <SelectContent {...filterContentProps} className={`${filterContentClassName} max-h-[min(22rem,var(--available-height))]`}>
                  <SelectGroup className={filterGroupClassName}>
                    <SelectItem value="all" className={filterItemClassName}>
                      {selectedDay === "all" ? `Semua Sesi (${sessions.length} Sesi)` : allSessionsLabel}
                    </SelectItem>
                  </SelectGroup>
                  {(selectedDay === "all" ? dayNumbers : [Number(selectedDay)]).map((dayNum) => {
                    const daySessions = sessions.filter(
                      (s) => (s.hari ?? (s.id <= 3 ? 1 : s.id <= 6 ? 2 : 3)) === dayNum
                    );
                    if (daySessions.length === 0) return null;
                    const dayTitle = getDayLabel(dayNum);

                    return (
                      <SelectGroup key={`group-day-${dayNum}`} className={filterGroupClassName}>
                        <SelectSeparator className={filterSeparatorClassName} />
                        <SelectLabel className={filterLabelClassName}>{dayTitle}</SelectLabel>
                        {daySessions.map((s) => {
                          const label = `Sesi ${sessionOrderInDay.get(s.id) ?? s.id}: ${s.nama}`;
                          return (
                            <SelectItem key={s.id} value={String(s.id)} title={label} className={filterNestedItemClassName}>
                              {label}
                            </SelectItem>
                          );
                        })}
                      </SelectGroup>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>

            {/* Filter Daerah */}
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="rekap-filter-daerah" className="text-xs font-semibold text-ink-muted">Daerah</Label>
              <Select
                items={daerahFilterItems}
                value={selectedDaerah}
                onValueChange={(val) => setSelectedDaerah(val ?? "all")}
              >
                <SelectTrigger id="rekap-filter-daerah" title={selectedDaerahLabel} className={filterTriggerClassName}>
                  <MapPin className="size-4 text-brand-gold-text" aria-hidden="true" />
                  <SelectValue className="truncate" placeholder="Semua Daerah" />
                </SelectTrigger>
                <SelectContent {...filterContentProps} className={`${filterContentClassName} max-h-[min(20rem,var(--available-height))]`}>
                  <SelectGroup className={filterGroupClassName}>
                    <SelectItem value="all" className={filterItemClassName}>
                      Semua Daerah ({uniqueDaerahList.length})
                    </SelectItem>
                  </SelectGroup>
                  {uniqueDaerahList.length > 0 && (
                    <SelectGroup className={filterGroupClassName}>
                      <SelectSeparator className={filterSeparatorClassName} />
                      {uniqueDaerahList.map((daerah) => (
                        <SelectItem key={daerah} value={daerah} title={daerah} className={filterItemClassName}>
                          {daerah}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  )}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Desktop Table */}
        <div className="hidden lg:block">
          {view === "belum" ? (
            <Table>
              <TableHeader className="bg-surface">
                <TableRow className="border-line hover:bg-surface">
                  <TableHead className="w-12 text-center text-xs font-bold text-ink-muted">No</TableHead>
                  <TableHead className="text-xs font-bold text-ink-muted">Nama Peserta</TableHead>
                  <TableHead className="text-xs font-bold text-ink-muted">Perwakilan / Asal</TableHead>
                  <TableHead className="text-xs font-bold text-ink-muted">Jabatan</TableHead>
                  <TableHead className="w-36 text-center text-xs font-bold text-ink-muted">Keterangan Kehadiran</TableHead>
                  <TableHead className="w-28 text-center text-xs font-bold text-ink-muted">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {absentParticipants.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-36 py-8 text-center text-xs text-ink-muted">
                      <UserCheck className="mx-auto mb-2 size-8 text-ink-muted/40" />
                      {participants.length === 0
                        ? "Belum ada akun peserta terdaftar."
                        : "Semua peserta sudah hadir untuk kriteria filter ini."}
                    </TableCell>
                  </TableRow>
                ) : (
                  absentParticipants.map((p, idx) => (
                    <TableRow key={p.id} className="border-line transition-colors hover:bg-surface/60">
                      <TableCell className="text-center text-xs font-medium text-ink-muted tabular-nums">{idx + 1}</TableCell>
                      <TableCell className="text-sm font-semibold text-primary">{p.nama}</TableCell>
                      <TableCell className="text-xs text-ink-muted">{p.perwakilan_daerah}</TableCell>
                      <TableCell className="text-xs text-ink-muted">
                        {p.jabatan ? p.jabatan : <span className="text-[10px] text-ink-muted/60">-</span>}
                      </TableCell>
                      <TableCell className="text-center">
                        {p.keterangan_kehadiran && KEHADIRAN_BADGE[p.keterangan_kehadiran] ? (
                          <Badge className={cn("text-[10px] font-semibold", KEHADIRAN_BADGE[p.keterangan_kehadiran].className)}>
                            {KEHADIRAN_BADGE[p.keterangan_kehadiran].label}
                          </Badge>
                        ) : (
                          <span className="text-[10px] text-ink-muted/60">-</span>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge className="border-red-200 bg-red-50 text-[10px] font-semibold text-danger hover:bg-red-50">
                          Belum Hadir
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          ) : (
            <Table>
              <TableHeader className="bg-surface">
                <TableRow className="border-line hover:bg-surface">
                  <TableHead className="w-12 text-center text-xs font-bold text-ink-muted">No</TableHead>
                  <TableHead className="w-36 text-xs font-bold text-ink-muted">Waktu (WIB)</TableHead>
                  <TableHead className="w-52 text-xs font-bold text-ink-muted">Hari &amp; Sesi</TableHead>
                  <TableHead className="text-xs font-bold text-ink-muted">Nama &amp; Jabatan</TableHead>
                  <TableHead className="text-xs font-bold text-ink-muted">Perwakilan / Asal</TableHead>
                  <TableHead className="w-28 text-center text-xs font-bold text-ink-muted">Status</TableHead>
                  <TableHead className="w-28 text-center text-xs font-bold text-ink-muted">Peringkat</TableHead>
                  <TableHead className="w-14 text-right text-xs font-bold text-ink-muted">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredAttendances.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="h-36 py-8 text-center text-xs text-ink-muted">
                      <Clock className="mx-auto mb-2 size-8 text-ink-muted/40" />
                      Belum ada catatan presensi yang cocok dengan kriteria filter.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredAttendances.map((item, idx) => {
                    const sessionInfo = sessionInfoMap.get(item.session_id);
                    const sessionName = sessionInfo?.nama || `Sesi ${item.session_id}`;
                    const sessionDay = sessionInfo?.hari ?? (item.session_id <= 3 ? 1 : item.session_id <= 6 ? 2 : 3);
                    const wibTime = formatToWibDateTime(item.checked_in_at);
                    const rank = rankByAttendanceId.get(item.id);

                    return (
                      <TableRow key={item.id} className="border-line transition-colors hover:bg-surface/60">
                        <TableCell className="text-center text-xs font-medium text-ink-muted tabular-nums">
                          {idx + 1}
                        </TableCell>
                        <TableCell className="font-mono text-xs whitespace-nowrap text-ink tabular-nums">
                          {wibTime}
                        </TableCell>
                        <TableCell className="whitespace-normal">
                          <div className="space-y-1">
                            <span className="inline-block rounded-md border border-line bg-surface px-1.5 py-0.5 text-[10px] font-semibold text-ink-muted">
                              Hari {sessionDay}
                            </span>
                            <p className="text-xs font-semibold text-primary">{sessionName}</p>
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-normal">
                          <div className="space-y-1">
                            <p className="text-sm font-bold text-primary">{item.nama}</p>
                            {item.jabatan && (
                              <span className="inline-flex rounded-full border border-brand-green/25 bg-green-100/50 px-2 py-0.5 text-[10px] font-semibold text-brand-green-deep">
                                {item.jabatan}
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-xs font-medium text-ink-muted">
                          {item.perwakilan_daerah}
                        </TableCell>
                        <TableCell className="text-center">
                          {item.is_walk_in ? (
                            <Badge className="border-gold-300 bg-gold-100 text-[10px] font-semibold text-brand-gold-text hover:bg-gold-100">
                              Tamu Baru
                            </Badge>
                          ) : (
                            <Badge className="border-brand-green/30 bg-green-100 text-[10px] font-semibold text-brand-green-deep hover:bg-green-100">
                              Terdaftar
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-center">
                          {rank === "first" ? (
                            <Badge className="inline-flex items-center gap-1 border-brand-gold/40 bg-gold-100 text-[10px] font-bold text-brand-gold-text hover:bg-gold-100">
                              <Award className="size-3 text-brand-gold-text" />
                              3 Pertama
                            </Badge>
                          ) : rank === "last" ? (
                            <Badge className="inline-flex items-center gap-1 border-red-200 bg-red-50 text-[10px] font-bold text-danger hover:bg-red-50">
                              <AlertCircle className="size-3 text-danger" />
                              5 Terakhir
                            </Badge>
                          ) : (
                            <span className="text-[11px] text-ink-muted/50">-</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setSelectedDelete(item)}
                            className="size-8 rounded-lg bg-red-50/70 text-danger transition-colors hover:bg-red-100 hover:text-danger"
                            title="Hapus entri absensi ini"
                            aria-label={`Hapus presensi ${item.nama}`}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          )}
        </div>
      </div>

      {/* Mobile Cards (< lg) */}
      <div className="space-y-2.5 lg:hidden">
        {view === "belum" ? (
          absentParticipants.length === 0 ? (
            <div className="rounded-2xl border border-line bg-white px-4 py-10 text-center text-xs text-ink-muted shadow-2xs">
              <UserCheck className="mx-auto mb-2 size-7 text-ink-muted/40" />
              {participants.length === 0
                ? "Belum ada akun peserta terdaftar."
                : "Semua peserta sudah hadir untuk kriteria filter ini."}
            </div>
          ) : (
            absentParticipants.map((p) => (
              <div key={p.id} className="space-y-2 rounded-2xl border border-line bg-white p-3.5 shadow-2xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-heading text-sm font-bold text-primary">{p.nama}</p>
                    <p className="truncate text-xs text-ink-muted">
                      {p.perwakilan_daerah}
                      {p.jabatan ? ` • ${p.jabatan}` : ""}
                    </p>
                  </div>
                  <Badge className="shrink-0 border-red-200 bg-red-50 text-[10px] font-semibold text-danger">
                    Belum Hadir
                  </Badge>
                </div>
                {p.keterangan_kehadiran && KEHADIRAN_BADGE[p.keterangan_kehadiran] && (
                  <div>
                    <Badge className={cn("text-[10px] font-semibold", KEHADIRAN_BADGE[p.keterangan_kehadiran].className)}>
                      {KEHADIRAN_BADGE[p.keterangan_kehadiran].label}
                    </Badge>
                  </div>
                )}
              </div>
            ))
          )
        ) : filteredAttendances.length === 0 ? (
          <div className="rounded-2xl border border-line bg-white px-4 py-10 text-center text-xs text-ink-muted shadow-2xs">
            <Clock className="mx-auto mb-2 size-7 text-ink-muted/40" />
            Belum ada catatan presensi yang cocok dengan kriteria filter.
          </div>
        ) : (
          filteredAttendances.map((item) => {
            const sessionInfo = sessionInfoMap.get(item.session_id);
            const sessionName = sessionInfo?.nama || `Sesi ${item.session_id}`;
            const sessionDay = sessionInfo?.hari ?? (item.session_id <= 3 ? 1 : item.session_id <= 6 ? 2 : 3);
            const wibTime = formatToWibDateTime(item.checked_in_at);
            const rank = rankByAttendanceId.get(item.id);

            return (
              <div key={item.id} className="space-y-2 rounded-2xl border border-line bg-white p-3.5 shadow-2xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-medium text-ink-muted tabular-nums">
                    {wibTime}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setSelectedDelete(item)}
                    className="size-7 rounded-lg text-danger hover:bg-red-50"
                    aria-label={`Hapus presensi ${item.nama}`}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>

                <div>
                  <p className="font-heading text-sm font-bold text-primary">{item.nama}</p>
                  <p className="truncate text-xs text-ink-muted">
                    {item.perwakilan_daerah}
                    {item.jabatan ? ` • ${item.jabatan}` : ""}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <span className="text-[11px] font-semibold text-brand-green-text">
                    Hari {sessionDay} &bull; {sessionName}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {item.is_walk_in ? (
                      <Badge className="border-gold-300 bg-gold-100 text-[10px] font-semibold text-brand-gold-text">
                        Tamu Baru
                      </Badge>
                    ) : (
                      <Badge className="border-brand-green/30 bg-green-100 text-[10px] font-semibold text-brand-green-deep">
                        Terdaftar
                      </Badge>
                    )}
                    {rank === "first" && (
                      <Badge className="border-brand-gold/40 bg-gold-100 text-[10px] font-bold text-brand-gold-text">
                        3 Pertama
                      </Badge>
                    )}
                    {rank === "last" && (
                      <Badge className="border-red-200 bg-red-50 text-[10px] font-bold text-danger">
                        5 Terakhir
                      </Badge>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Dialog Konfirmasi Hapus Kehadiran (FR-18) */}
      <Dialog
        open={Boolean(selectedDelete)}
        onOpenChange={(open) => !open && setSelectedDelete(null)}
      >
        <DialogContent className="max-w-md p-6 rounded-3xl">
          <DialogHeader>
            <DialogTitle className="font-heading text-lg font-bold text-danger flex items-center gap-2">
              <Trash2 className="w-5 h-5 text-danger" />
              Hapus Catatan Kehadiran?
            </DialogTitle>
            <DialogDescription className="text-xs text-ink-muted leading-relaxed">
              Apakah Anda yakin ingin menghapus catatan presensi untuk{" "}
              <strong className="text-primary font-semibold">
                {selectedDelete?.nama}
              </strong>{" "}
              di sesi{" "}
              <strong className="text-primary font-semibold">
                {sessionInfoMap.get(selectedDelete?.session_id || 0)?.nama ||
                  `Sesi ${selectedDelete?.session_id}`}
              </strong>
              ? Peserta ini akan dapat melakukan presensi ulang jika diperlukan.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4 flex items-center justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => setSelectedDelete(null)}
              disabled={isDeleting}
              className="rounded-xl border-line text-xs"
            >
              Batal
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirmDelete}
              disabled={isDeleting}
              className="rounded-xl bg-danger hover:bg-red-700 text-white text-xs font-semibold"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                  Menghapus...
                </>
              ) : (
                "Hapus Kehadiran"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
