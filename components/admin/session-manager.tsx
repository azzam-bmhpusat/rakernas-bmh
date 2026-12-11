"use client";

import { useState, useTransition, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
  Users,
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

  return (
    <div className="space-y-6">
      {/* Header & Tombol Tambah Sesi */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-wider text-brand-green-text uppercase">
            {activeTenantName}
          </p>
          <h2 className="font-heading text-xl font-bold text-primary">
            Daftar Sesi Rapat ({sessions.length})
          </h2>
        </div>
        <div className="flex flex-wrap gap-2">
          {sessions.length === 0 && (
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={handleSeedTemplate}
              className="h-10 gap-2 rounded-xl border-line bg-white text-xs font-semibold text-primary"
            >
              {isPending ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4 text-brand-gold-text" />}
              Buat Template 9 Sesi (3 Hari)
            </Button>
          )}
          <Button
            type="button"
            onClick={openCreate}
            disabled={isPending}
            className="h-10 gap-2 rounded-xl bg-primary px-4 text-xs font-semibold text-white hover:bg-brand-green-deep"
          >
            <Plus className="size-4" />
            Tambah Sesi
          </Button>
        </div>
      </div>

      {/* Kartu Informasi */}
      <div className="flex items-start gap-3 rounded-2xl border border-brand-green/20 bg-secondary/60 p-4 text-xs leading-relaxed text-primary">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-brand-green-text" />
        <div>
          <span className="font-bold">Kendali Presensi Acara:</span> Saat status
          sesi diubah menjadi <strong>Ditutup</strong>, peserta tidak dapat mengisi
          kehadiran untuk sesi tersebut. Anda dapat menambah, mengubah, atau menghapus
          sesi secara fleksibel sesuai kebutuhan agenda rapat {activeTenantName}.
        </div>
      </div>

      {dayGroups.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-surface/50 px-6 py-12 text-center">
          <CalendarDays className="mx-auto mb-3 size-8 text-ink-muted/60" />
          <p className="font-heading text-base font-semibold text-primary">
            Belum ada sesi rapat untuk {activeTenantName}
          </p>
          <p className="mx-auto mt-1 max-w-md text-xs text-ink-muted">
            Tambahkan sesi satu per satu sesuai jadwal rapat Anda, atau klik tombol
            Template 9 Sesi untuk langsung membuat jadwal 3 hari (Pagi, Isoma, Malam).
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {dayGroups.map(([dayNumber, daySessions]) => (
            <div key={`day-group-${dayNumber}`} className="space-y-3">
              <div className="flex items-center gap-2 border-b border-line pb-1">
                <CalendarDays className="h-4 w-4 text-brand-green-text" />
                <h3 className="font-heading text-sm font-bold text-primary">
                  {dayTitleOf(dayNumber)}
                </h3>
                <span className="text-[11px] text-ink-muted">
                  ({daySessions.length} Sesi)
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {daySessions.map((session, idx) => {
                  const isActive = session.is_active;
                  const count = attendancesCountBySession[session.id] || 0;
                  const isLoadingThis = isPending && loadingId === session.id;
                  const sessionOrder = idx + 1;

                  return (
                    <Card
                      key={session.id}
                      className={`rounded-2xl border transition-all ${
                        isActive
                          ? "border-line bg-white shadow-xs hover:border-brand-green/50"
                          : "border-dashed border-line/80 bg-surface/80 opacity-90"
                      }`}
                    >
                      <CardContent className="flex h-full flex-col justify-between space-y-4 p-5">
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-3">
                              <div
                                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl font-heading text-lg font-bold ${
                                  isActive
                                    ? "bg-green-100 text-primary"
                                    : "bg-muted text-ink-muted"
                                }`}
                              >
                                {sessionOrder}
                              </div>
                              <div className="min-w-0">
                                <h3 className="font-heading text-sm leading-tight font-bold text-primary">
                                  {session.nama}
                                </h3>
                                <p className="mt-0.5 truncate font-mono text-[10px] text-ink-muted">
                                  ID: {session.id} &bull; {session.slug}
                                </p>
                              </div>
                            </div>

                            {isActive ? (
                              <Badge className="flex shrink-0 items-center gap-1 border-brand-green/30 bg-green-100 px-2 py-0.5 text-[10px] font-bold text-brand-green-deep hover:bg-green-100">
                                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand-green" />
                                Buka
                              </Badge>
                            ) : (
                              <Badge
                                variant="outline"
                                className="flex shrink-0 items-center gap-1 border-line bg-muted px-2 py-0.5 text-[10px] font-bold text-ink-muted"
                              >
                                <Lock className="h-2.5 w-2.5" />
                                Ditutup
                              </Badge>
                            )}
                          </div>

                          <div className="space-y-1.5 border-t border-line/50 pt-2 text-xs">
                            <div className="flex items-center justify-between text-ink-muted">
                              <span className="flex items-center gap-1.5">
                                <Users className="h-3.5 w-3.5 text-brand-green-text" />
                                Kehadiran Masuk:
                              </span>
                              <span className="font-mono font-semibold text-primary">
                                {count} Tamu
                              </span>
                            </div>

                            <div className="flex items-center justify-between text-ink-muted">
                              <span className="flex items-center gap-1.5">
                                <Calendar className="h-3.5 w-3.5 text-brand-gold-text" />
                                Tanggal:
                              </span>
                              <span className="text-[11px] font-medium text-foreground">
                                {session.tanggal || "Sesuai Jadwal"}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="space-y-2 pt-2">
                          <div className="flex gap-1.5">
                            <Button
                              onClick={() => handleToggle(session)}
                              disabled={isPending}
                              variant={isActive ? "outline" : "default"}
                              className={`h-10 flex-1 cursor-pointer rounded-xl text-xs font-semibold transition-all ${
                                isActive
                                  ? "border-danger/30 text-danger hover:border-danger hover:bg-danger/10 hover:text-danger"
                                  : "bg-primary text-white shadow-xs hover:bg-brand-green-deep"
                              }`}
                            >
                              {isLoadingThis ? (
                                <>
                                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                                  Memproses...
                                </>
                              ) : isActive ? (
                                <>
                                  <Lock className="mr-1.5 h-3.5 w-3.5" />
                                  Tutup Sesi
                                </>
                              ) : (
                                <>
                                  <Unlock className="mr-1.5 h-3.5 w-3.5 text-brand-gold-soft" />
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
                              className="h-10 w-10 shrink-0 rounded-xl border-line"
                              title="Edit sesi"
                            >
                              <Pencil className="size-3.5" />
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              disabled={isPending}
                              onClick={() => setDeleting(session)}
                              className="h-10 w-10 shrink-0 rounded-xl border-line text-danger hover:bg-danger/10"
                              title="Hapus sesi"
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          </div>

                          <Link
                            href={tenantDisplayPath(activeTenantSlug, "display", session.id)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-line bg-secondary/30 text-xs font-semibold text-ink transition-all hover:border-ring hover:bg-white hover:text-primary"
                            title={`Buka tampilan videotron untuk ${session.nama}`}
                          >
                            <Tv className="h-3.5 w-3.5 text-brand-green-text" />
                            Tampilkan di Videotron
                            <ExternalLink className="ml-0.5 h-3 w-3 text-ink-muted/70" />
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
    </div>
  );
}
