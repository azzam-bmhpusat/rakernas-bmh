"use client";

import { AdminPage } from "@/components/motion/admin-motion";
import { useState, useTransition, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { cn } from "cn";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Lock,
  Unlock,
  Calendar,
  Info,
  Loader2,
  Tv,
  ExternalLink,
  CalendarDays,
  Plus,
  Pencil,
  Trash2,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import {
  createSessionAction,
  deleteSessionAction,
  seedDefaultSessionsAction,
  toggleSessionStatusAction,
  updateSessionAction,
} from "@/app/admin/actions";
import { tenantDisplayPath } from "@/lib/tenant";

export interface AdminSessionItem {
  id: number;
  slug: string;
  nama: string;
  hari?: number;
  tanggal?: string | null;
  is_active: boolean;
}

interface SessionManagerProps {
  initialSessions: AdminSessionItem[];
  attendancesCountBySession?: Record<number, number>;
  activeTenantSlug?: string;
  activeTenantName?: string;
}

const HARI_NAMES = ["Hari Pertama", "Hari Kedua", "Hari Ketiga"];
function dayTitleOf(dayNumber: number) {
  return HARI_NAMES[dayNumber - 1] ?? `Hari ke-${dayNumber}`;
}

export function SessionManager({
  initialSessions,
  attendancesCountBySession = {},
  activeTenantSlug = "pusat",
  activeTenantName = "BMH Pusat",
}: SessionManagerProps) {
  const router = useRouter();
  const [sessions, setSessions] = useState<AdminSessionItem[]>(initialSessions);
  const [prevInitial, setPrevInitial] = useState(initialSessions);
  if (initialSessions !== prevInitial) {
    setPrevInitial(initialSessions);
    setSessions(initialSessions);
  }

  const [loadingId, setLoadingId] = useState<number | null>(null);
  const [selectedDay, setSelectedDay] = useState<number | "all">("all");
  const [isPending, startTransition] = useTransition();

  // Dialog Tambah / Edit Sesi
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AdminSessionItem | null>(null);
  const [nama, setNama] = useState("");
  const [hari, setHari] = useState("1");
  const [tanggal, setTanggal] = useState("");
  const [isActive, setIsActive] = useState(true);

  // Dialog Hapus Sesi
  const [deleting, setDeleting] = useState<AdminSessionItem | null>(null);

  const handleToggle = (session: AdminSessionItem) => {
    const nextStatus = !session.is_active;
    const actionLabel = nextStatus ? "membuka" : "menutup";

    setLoadingId(session.id);
    startTransition(async () => {
      setSessions((prev) =>
        prev.map((s) =>
          s.id === session.id ? { ...s, is_active: nextStatus } : s
        )
      );

      const res = await toggleSessionStatusAction(session.id, nextStatus);
      setLoadingId(null);

      if (res.success) {
        toast.success(
          `Sesi ${session.nama} berhasil ${nextStatus ? "dibuka" : "ditutup"}.`
        );
        router.refresh();
      } else {
        setSessions((prev) =>
          prev.map((s) =>
            s.id === session.id ? { ...s, is_active: session.is_active } : s
          )
        );
        toast.error(res.error || `Gagal ${actionLabel} sesi.`);
      }
    });
  };

  const openCreate = () => {
    setEditing(null);
    setNama("");
    setHari("1");
    setTanggal("");
    setIsActive(true);
    setFormOpen(true);
  };

  const openEdit = (s: AdminSessionItem) => {
    setEditing(s);
    setNama(s.nama);
    setHari(String(s.hari ?? 1));
    setTanggal(s.tanggal ?? "");
    setIsActive(s.is_active);
    setFormOpen(true);
  };

  const handleSaveSession = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      nama,
      hari: Number(hari),
      tanggal: tanggal.trim() || null,
      is_active: isActive,
    };
    startTransition(async () => {
      const res = editing
        ? await updateSessionAction(editing.id, payload)
        : await createSessionAction(payload);
      if (!res.success || !res.data) {
        toast.error(res.error ?? "Gagal menyimpan sesi.");
        return;
      }
      if (editing) {
        setSessions((prev) => prev.map((s) => (s.id === editing.id ? res.data! : s)));
      } else {
        setSessions((prev) => [...prev, res.data!]);
      }
      toast.success(res.message ?? "Sesi tersimpan.");
      setFormOpen(false);
      router.refresh();
    });
  };

  const handleDeleteSession = () => {
    if (!deleting) return;
    const target = deleting;
    startTransition(async () => {
      const res = await deleteSessionAction(target.id);
      if (!res.success) {
        toast.error(res.error ?? "Gagal menghapus sesi.");
        return;
      }
      setSessions((prev) => prev.filter((s) => s.id !== target.id));
      toast.success(res.message ?? "Sesi dihapus.");
      setDeleting(null);
      router.refresh();
    });
  };

  const handleSeedTemplate = () => {
    startTransition(async () => {
      const res = await seedDefaultSessionsAction();
      if (!res.success) {
        toast.error(res.error ?? "Gagal membuat template sesi.");
        return;
      }
      toast.success(res.message ?? "Template sesi berhasil dibuat.");
      router.refresh();
    });
  };

  // Kelompokkan sesi secara dinamis berdasarkan nilai `hari`
  const dayGroups = useMemo(() => {
    const map = new Map<number, AdminSessionItem[]>();
    for (const s of sessions) {
      const h = s.hari ?? (s.id <= 3 ? 1 : s.id <= 6 ? 2 : 3);
      const list = map.get(h) ?? [];
      list.push(s);
      map.set(h, list);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a - b);
  }, [sessions]);

  const openCount = sessions.filter((s) => s.is_active).length;
  const closedCount = sessions.length - openCount;
  const visibleGroups =
    selectedDay === "all" ? dayGroups : dayGroups.filter(([d]) => d === selectedDay);
  const maxSessionCount = Math.max(
    1,
    ...sessions.map((s) => attendancesCountBySession[s.id] || 0)
  );

  return (
    <AdminPage className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col gap-3.5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="text-[11px] font-bold tracking-wider text-brand-green-text uppercase">
            {activeTenantName} &bull; Absensi
          </p>
          <h1 className="font-heading text-2xl font-bold text-primary sm:text-[28px]">
            Kelola Sesi Acara
          </h1>
          <p className="hidden text-sm text-ink-muted sm:block">
            Buka atau tutup presensi per sesi rapat dan pantau tampilan videotron.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-2.5">
          {sessions.length === 0 && (
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={handleSeedTemplate}
              className="h-10 gap-2 rounded-xl border-line bg-white px-4 text-xs font-semibold text-primary hover:bg-secondary sm:h-[42px]"
            >
              {isPending ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4 text-brand-gold-text" />}
              Template 3 Hari
            </Button>
          )}
          <Button
            type="button"
            onClick={openCreate}
            disabled={isPending}
            className="h-11 gap-2 rounded-xl bg-primary px-4 text-xs font-semibold text-white hover:bg-brand-green-deep sm:h-[42px] sm:px-5 sm:text-sm"
          >
            <Plus className="size-4" aria-hidden="true" />
            <span>Tambah Sesi</span>
          </Button>
        </div>
      </div>

      {/* Info Strip + Ringkasan Status + Filter Hari */}
      <div className="flex flex-col gap-3 rounded-2xl border border-brand-green/25 bg-green-100/35 p-3.5 sm:px-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-2.5 text-xs leading-relaxed text-primary lg:items-center">
          <Info className="mt-0.5 size-4 shrink-0 text-brand-green-text lg:mt-0" aria-hidden="true" />
          <span>
            <strong>Kendali Presensi:</strong> Sesi berstatus <strong>Ditutup</strong> tidak dapat
            menerima presensi baru dari scanner maupun peserta.
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold">
            <span className="rounded-lg bg-white px-2.5 py-1 text-brand-green-deep shadow-2xs tabular-nums">
              {openCount} Buka
            </span>
            <span className="rounded-lg bg-white px-2.5 py-1 text-ink-muted shadow-2xs tabular-nums">
              {closedCount} Ditutup
            </span>
          </div>

          {dayGroups.length > 0 && (
            <div
              role="group"
              aria-label="Filter sesi berdasarkan hari"
              className="flex flex-wrap items-center gap-1 rounded-xl border border-line bg-white p-1"
            >
              <Button
                type="button"
                size="xs"
                variant={selectedDay === "all" ? "default" : "ghost"}
                aria-pressed={selectedDay === "all"}
                onClick={() => setSelectedDay("all")}
                className={cn(
                  "px-2.5 text-xs font-semibold",
                  selectedDay !== "all" && "text-ink-muted hover:text-primary"
                )}
              >
                Semua ({sessions.length})
              </Button>
              {dayGroups.map(([dayNum, list]) => (
                <Button
                  key={dayNum}
                  type="button"
                  size="xs"
                  variant={selectedDay === dayNum ? "default" : "ghost"}
                  aria-pressed={selectedDay === dayNum}
                  onClick={() => setSelectedDay(dayNum)}
                  className={cn(
                    "px-2.5 text-xs font-semibold",
                    selectedDay !== dayNum && "text-ink-muted hover:text-primary"
                  )}
                >
                  Hari {dayNum} ({list.length})
                </Button>
              ))}
            </div>
          )}
        </div>
      </div>

      {visibleGroups.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-white px-6 py-12 text-center shadow-2xs">
          <CalendarDays className="mx-auto mb-3 size-8 text-ink-muted/60" aria-hidden="true" />
          <p className="font-heading text-base font-semibold text-primary">
            Belum ada sesi rapat untuk {activeTenantName}
          </p>
          <p className="mx-auto mt-1 max-w-md text-xs text-ink-muted">
            Tambahkan sesi satu per satu sesuai jadwal rapat Anda, atau klik tombol
            Template 3 Hari untuk langsung membuat jadwal dasar.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {visibleGroups.map(([dayNumber, daySessions]) => (
            <div key={`day-group-${dayNumber}`} className="space-y-3">
              <div className="flex items-center gap-2">
                <CalendarDays className="size-4 text-brand-green-text" aria-hidden="true" />
                <h2 className="font-heading text-sm font-bold text-primary">
                  {dayTitleOf(dayNumber)}
                </h2>
                <span className="text-xs text-ink-muted">({daySessions.length} Sesi)</span>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {daySessions.map((session, idx) => {
                  const isActive = session.is_active;
                  const count = attendancesCountBySession[session.id] || 0;
                  const isLoadingThis = isPending && loadingId === session.id;
                  const sessionOrder = idx + 1;
                  const fillPct = count > 0 ? Math.max(8, Math.round((count / maxSessionCount) * 100)) : 0;

                  return (
                    <Card
                      key={session.id}
                      className={cn(
                        "rounded-2xl border transition-colors shadow-2xs",
                        isActive
                          ? "border-line bg-white hover:border-brand-green/50"
                          : "border-line bg-white/85"
                      )}
                    >
                      <CardContent className="flex h-full flex-col justify-between space-y-4 p-4 sm:p-5">
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-2.5">
                            <div className="flex min-w-0 items-center gap-3">
                              <div
                                className={cn(
                                  "flex size-10 shrink-0 items-center justify-center rounded-xl font-heading text-base font-bold",
                                  isActive
                                    ? "bg-green-100 text-primary"
                                    : "bg-surface text-ink-muted"
                                )}
                              >
                                {sessionOrder}
                              </div>
                              <div className="min-w-0">
                                <h3 className="line-clamp-2 font-heading text-sm leading-snug font-bold text-primary">
                                  {session.nama}
                                </h3>
                              </div>
                            </div>

                            {isActive ? (
                              <Badge className="flex shrink-0 items-center gap-1 border-brand-green/30 bg-green-100 px-2.5 py-0.5 text-[10px] font-bold text-brand-green-deep hover:bg-green-100">
                                <span className="size-1.5 rounded-full bg-brand-green" aria-hidden="true" />
                                Buka
                              </Badge>
                            ) : (
                              <Badge
                                variant="outline"
                                className="flex shrink-0 items-center gap-1 border-line bg-surface px-2.5 py-0.5 text-[10px] font-bold text-ink-muted"
                              >
                                <Lock className="size-2.5" aria-hidden="true" />
                                Ditutup
                              </Badge>
                            )}
                          </div>

                          <div className="space-y-2 border-t border-line/60 pt-3 text-xs">
                            <div className="flex items-center justify-between text-ink-muted">
                              <span>Kehadiran</span>
                              <span className="font-mono font-bold text-primary tabular-nums">
                                {count} Tamu
                              </span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface">
                              <div
                                className="h-full rounded-full bg-brand-green transition-[width] duration-300"
                                style={{ width: `${fillPct}%` }}
                              />
                            </div>
                            <div className="flex items-center justify-between pt-0.5 text-ink-muted">
                              <span className="flex items-center gap-1.5">
                                <Calendar className="size-3.5 text-brand-gold-text" aria-hidden="true" />
                                Tanggal
                              </span>
                              <span className="text-[11px] font-semibold text-primary">
                                {session.tanggal || "Sesuai Jadwal"}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="space-y-2 pt-1">
                          <div className="flex gap-2">
                            <Button
                              onClick={() => handleToggle(session)}
                              disabled={isPending}
                              variant={isActive ? "outline" : "default"}
                              className={cn(
                                "h-10 flex-1 cursor-pointer rounded-xl text-xs font-semibold transition-all",
                                isActive
                                  ? "border-red-200 bg-white text-danger hover:border-danger hover:bg-red-50 hover:text-danger"
                                  : "bg-primary text-white shadow-2xs hover:bg-brand-green-deep"
                              )}
                            >
                              {isLoadingThis ? (
                                <>
                                  <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                                  Memproses...
                                </>
                              ) : isActive ? (
                                <>
                                  <Lock className="mr-1.5 size-3.5" aria-hidden="true" />
                                  Tutup Sesi
                                </>
                              ) : (
                                <>
                                  <Unlock className="mr-1.5 size-3.5 text-brand-gold-soft" aria-hidden="true" />
                                  Buka Sesi
                                </>
                              )}
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              disabled={isPending}
                              onClick={() => openEdit(session)}
                              className="size-10 shrink-0 rounded-xl border-line bg-white hover:bg-secondary"
                              title="Edit sesi"
                              aria-label={`Edit sesi ${session.nama}`}
                            >
                              <Pencil className="size-3.5 text-primary" aria-hidden="true" />
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              disabled={isPending}
                              onClick={() => setDeleting(session)}
                              className="size-10 shrink-0 rounded-xl border-red-200 bg-red-50/70 text-danger hover:bg-red-100"
                              title="Hapus sesi"
                              aria-label={`Hapus sesi ${session.nama}`}
                            >
                              <Trash2 className="size-3.5" aria-hidden="true" />
                            </Button>
                          </div>

                          <Link
                            href={tenantDisplayPath(activeTenantSlug, "display", session.id)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-line bg-surface text-xs font-semibold text-primary transition-colors hover:border-ring hover:bg-secondary"
                            title={`Buka tampilan videotron untuk ${session.nama}`}
                          >
                            <Tv className="size-3.5 text-brand-green-text" aria-hidden="true" />
                            <span>Tampilkan di Videotron</span>
                            <ExternalLink className="size-3 text-ink-muted" aria-hidden="true" />
                          </Link>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Dialog Tambah / Edit Sesi */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="rounded-2xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-heading text-primary">
              {editing ? "Edit Sesi Rapat" : "Tambah Sesi Rapat"}
            </DialogTitle>
            <DialogDescription>
              Atur nama sesi, urutan hari, tanggal pelaksanaan, dan status aktif.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveSession} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="session-nama">Nama Sesi</Label>
              <Input
                id="session-nama"
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                placeholder="Contoh: Pembukaan Rapat Kerja"
                required
                className="h-10 rounded-xl"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="session-hari">Hari Ke-</Label>
                <Input
                  id="session-hari"
                  type="number"
                  min={1}
                  max={30}
                  value={hari}
                  onChange={(e) => setHari(e.target.value)}
                  required
                  className="h-10 rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="session-tanggal">Tanggal (Opsional)</Label>
                <Input
                  id="session-tanggal"
                  type="date"
                  value={tanggal}
                  onChange={(e) => setTanggal(e.target.value)}
                  className="h-10 rounded-xl"
                />
              </div>
            </div>
            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-line p-3 text-xs font-medium text-ink">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="accent-primary"
              />
              Sesi langsung dibuka untuk absensi
            </label>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)} className="rounded-xl">
                Batal
              </Button>
              <Button type="submit" disabled={isPending} className="rounded-xl bg-primary text-white">
                {isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
                Simpan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Konfirmasi Hapus Sesi */}
      <Dialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <DialogContent className="rounded-2xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-heading text-danger">Hapus Sesi?</DialogTitle>
            <DialogDescription>
              Sesi <strong>{deleting?.nama}</strong> akan dihapus beserta{" "}
              <strong>{deleting ? attendancesCountBySession[deleting.id] ?? 0 : 0}</strong> data
              absensi di dalamnya. Tindakan ini tidak dapat dibatalkan.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeleting(null)} className="rounded-xl">
              Batal
            </Button>
            <Button
              type="button"
              disabled={isPending}
              onClick={handleDeleteSession}
              className="rounded-xl bg-danger text-white hover:bg-danger/90"
            >
              {isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
              Ya, Hapus Sesi
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminPage>
  );
}
