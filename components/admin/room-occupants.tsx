"use client";

import { AdminPage } from "@/components/motion/admin-motion";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertTriangle,
  BedDouble,
  CheckCircle2,
  DoorOpen,
  ExternalLink,
  Loader2,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
} from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { ContentFormDialog, type ContentRowData } from "@/components/admin/content-manager";
import { deleteContent, saveHotelContact, setRoomOccupants } from "@/app/(admin)/kelola-konten/actions";
import type { FieldErrors } from "@/lib/content/schema";

export type PesertaOption = { id: string; nama: string; wilayah: string; roomId: number | null };
export type RoomData = ContentRowData & {
  nomor: string;
  lantai?: number | string | null;
  kapasitas: number;
  penghuni: string[];
};

type RoomStatusFilter = "all" | "available" | "full";

/** Kelola kamar + penghuni (dipilih dari semua akun kecuali role user). */
export function RoomManager({
  rooms,
  peserta,
  tenantName,
  publicHref = "/informasi-kamar-hotel",
}: {
  rooms: RoomData[];
  peserta: PesertaOption[];
  tenantName?: string;
  publicHref?: string;
}) {
  const router = useRouter();
  const [occupantEditing, setOccupantEditing] = useState<RoomData | null>(null);
  const [roomEditing, setRoomEditing] = useState<RoomData | "new" | null>(null);
  const [roomToDelete, setRoomToDelete] = useState<RoomData | null>(null);
  const [isDeleting, startDeleteTransition] = useTransition();

  const [query, setQuery] = useState("");
  const [floorFilter, setFloorFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<RoomStatusFilter>("all");

  const pesertaById = useMemo(
    () => new Map(peserta.map((p) => [p.id, p])),
    [peserta],
  );

  const floorOptions = useMemo(() => {
    const vals = new Set<string>();
    for (const r of rooms) {
      const f = r.lantai !== null && r.lantai !== undefined ? String(r.lantai).trim() : "";
      if (f) vals.add(f);
    }
    return [...vals].sort((a, b) => a.localeCompare(b, "id", { numeric: true }));
  }, [rooms]);

  const stats = useMemo(() => {
    let full = 0;
    let totalOccupants = 0;
    let totalCapacity = 0;
    for (const r of rooms) {
      totalOccupants += r.penghuni.length;
      totalCapacity += r.kapasitas;
      if (r.kapasitas > 0 && r.penghuni.length >= r.kapasitas) full += 1;
    }
    return {
      total: rooms.length,
      full,
      available: Math.max(0, rooms.length - full),
      totalOccupants,
      totalCapacity,
    };
  }, [rooms]);

  const filteredRooms = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rooms.filter((r) => {
      const floorVal =
        r.lantai !== null && r.lantai !== undefined ? String(r.lantai).trim() : "";
      if (floorFilter !== "all" && floorVal !== floorFilter) return false;
      const isFull = r.kapasitas > 0 && r.penghuni.length >= r.kapasitas;
      if (statusFilter === "full" && !isFull) return false;
      if (statusFilter === "available" && isFull) return false;
      if (!q) return true;
      if (r.nomor.toLowerCase().includes(q)) return true;
      if (floorVal.toLowerCase().includes(q)) return true;
      return r.penghuni.some((id) => {
        const person = pesertaById.get(id);
        return (
          person &&
          (person.nama.toLowerCase().includes(q) ||
            person.wilayah.toLowerCase().includes(q))
        );
      });
    });
  }, [rooms, query, floorFilter, statusFilter, pesertaById]);

  const confirmDeleteRoom = () => {
    if (!roomToDelete) return;
    startDeleteTransition(async () => {
      const res = await deleteContent("room", roomToDelete.id);
      if (!res.success) return void toast.error(res.error);
      toast.success(`Kamar ${roomToDelete.nomor} dihapus.`);
      setRoomToDelete(null);
      router.refresh();
    });
  };

  return (
    <AdminPage as="section" className="space-y-5">
      {/* Header Halaman Terintegrasi */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-green-text">
            Hotel{tenantName ? ` • ${tenantName}` : ""}
          </p>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-primary sm:text-[26px]">
            Informasi Kamar Hotel
          </h1>
          <p className="text-sm text-ink-muted">
            Kelola data kamar, alokasi penghuni, ketentuan menginap, serta kontak panitia akomodasi.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {publicHref && (
            <Link
              href={publicHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-primary shadow-2xs transition-colors hover:bg-surface"
            >
              <ExternalLink className="size-4 text-brand-green-text" aria-hidden="true" />
              Halaman Publik
            </Link>
          )}
          <Button
            type="button"
            className="h-10 gap-2 rounded-xl px-4 text-sm font-semibold shadow-2xs"
            onClick={() => setRoomEditing("new")}
          >
            <Plus className="size-4" aria-hidden="true" />
            Tambah Kamar
          </Button>
        </div>
      </header>

      {/* 4 KPI Okupansi */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-white p-4 shadow-2xs">
          <div className="space-y-1">
            <p className="text-xs font-medium text-ink-muted">Total Kamar</p>
            <p className="font-heading text-2xl font-bold text-primary">{stats.total}</p>
          </div>
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-green-100/60 text-brand-green-text">
            <BedDouble className="size-5" aria-hidden="true" />
          </span>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-white p-4 shadow-2xs">
          <div className="space-y-1">
            <p className="text-xs font-medium text-ink-muted">Kamar Penuh</p>
            <p className="font-heading text-2xl font-bold text-primary">{stats.full}</p>
          </div>
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-green-100/60 text-brand-green-text">
            <CheckCircle2 className="size-5" aria-hidden="true" />
          </span>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-white p-4 shadow-2xs">
          <div className="space-y-1">
            <p className="text-xs font-medium text-ink-muted">Masih Tersedia</p>
            <p className="font-heading text-2xl font-bold text-primary">{stats.available}</p>
          </div>
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gold-50 text-brand-gold-text">
            <DoorOpen className="size-5" aria-hidden="true" />
          </span>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-white p-4 shadow-2xs">
          <div className="space-y-1">
            <p className="text-xs font-medium text-ink-muted">Total Penghuni</p>
            <p className="font-heading text-2xl font-bold text-primary">
              {stats.totalOccupants}
              <span className="ml-1 text-sm font-medium text-ink-muted">/{stats.totalCapacity}</span>
            </p>
          </div>
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-green-100/60 text-brand-green-text">
            <Users className="size-5" aria-hidden="true" />
          </span>
        </div>
      </div>

      {/* Daftar Kamar & Penghuni */}
      <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-2xs">
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative flex-1 sm:max-w-sm">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari nomor kamar atau nama penghuni..."
                aria-label="Cari kamar atau penghuni"
                className="h-10 rounded-xl border-line bg-surface/60 pl-9 text-sm"
              />
            </div>

            {floorOptions.length > 0 && (
              <Select value={floorFilter} onValueChange={(v) => setFloorFilter(v ?? "all")}>
                <SelectTrigger className="h-10 w-full rounded-xl border-line bg-white text-sm sm:w-44">
                  <SelectValue placeholder="Semua Lantai">
                    {(v: string | null) => (v && v !== "all" ? `Lantai ${v}` : "Semua Lantai")}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="rounded-xl">
                  <SelectItem value="all">Semua Lantai</SelectItem>
                  {floorOptions.map((f) => (
                    <SelectItem key={f} value={f}>
                      Lantai {f}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          <div
            role="tablist"
            aria-label="Filter status okupansi kamar"
            className="inline-flex w-full rounded-xl border border-line bg-surface p-1 sm:w-auto"
          >
            {(
              [
                ["all", `Semua (${rooms.length})`],
                ["available", `Tersedia (${stats.available})`],
                ["full", `Penuh (${stats.full})`],
              ] as const
            ).map(([key, text]) => {
              const active = statusFilter === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStatusFilter(key)}
                  className={
                    active
                      ? "flex-1 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-primary shadow-2xs sm:flex-initial"
                      : "flex-1 rounded-lg px-3 py-1.5 text-xs font-medium text-ink-muted hover:text-ink sm:flex-initial"
                  }
                >
                  {text}
                </button>
              );
            })}
          </div>
        </div>

        {/* Desktop Table */}
        <div className="hidden overflow-x-auto lg:block">
          <Table>
            <TableHeader className="bg-surface/60">
              <TableRow className="border-line hover:bg-transparent">
                <TableHead className="w-44 text-xs font-bold text-ink-muted">
                  No. Kamar &amp; Lantai
                </TableHead>
                <TableHead className="w-36 text-xs font-bold text-ink-muted">Okupansi</TableHead>
                <TableHead className="text-xs font-bold text-ink-muted">Daftar Penghuni</TableHead>
                <TableHead className="w-56 text-right text-xs font-bold text-ink-muted">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredRooms.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={4} className="h-32 text-center text-sm text-ink-muted">
                    {rooms.length === 0
                      ? "Belum ada data kamar. Klik Tambah Kamar untuk memulai."
                      : "Tidak ada kamar yang cocok dengan filter pencarian."}
                  </TableCell>
                </TableRow>
              ) : (
                filteredRooms.map((room) => {
                  const isFull = room.kapasitas > 0 && room.penghuni.length >= room.kapasitas;
                  const floorText =
                    room.lantai !== null && room.lantai !== undefined && String(room.lantai).trim()
                      ? `Lantai ${room.lantai}`
                      : "Lantai belum diatur";
                  const occupantList = room.penghuni
                    .map((id) => pesertaById.get(id))
                    .filter((p): p is PesertaOption => Boolean(p));

                  return (
                    <TableRow key={room.id} className="border-line hover:bg-surface/60">
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-green-100/50 text-brand-green-text">
                            <BedDouble className="size-4" aria-hidden="true" />
                          </span>
                          <div>
                            <p className="font-heading text-sm font-bold text-primary">
                              Kamar {room.nomor}
                            </p>
                            <p className="text-xs text-ink-muted">{floorText}</p>
                          </div>
                        </div>
                      </TableCell>

                      <TableCell>
                        <span
                          className={
                            isFull
                              ? "inline-flex items-center rounded-full bg-green-100/70 px-2.5 py-1 text-xs font-semibold text-brand-green-text"
                              : "inline-flex items-center rounded-full bg-gold-100/80 px-2.5 py-1 text-xs font-semibold text-brand-gold-text"
                          }
                        >
                          {room.penghuni.length}/{room.kapasitas} {isFull ? "Penuh" : "Tersedia"}
                        </span>
                      </TableCell>

                      <TableCell>
                        {occupantList.length === 0 ? (
                          <span className="text-xs italic text-ink-muted">Belum ada penghuni</span>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {occupantList.map((p) => (
                              <span
                                key={p.id}
                                title={`${p.nama} (${p.wilayah})`}
                                className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2 py-0.5 text-xs font-medium text-ink"
                              >
                                {p.nama}
                              </span>
                            ))}
                          </div>
                        )}
                      </TableCell>

                      <TableCell>
                        <div className="flex justify-end gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-8 gap-1.5 rounded-lg border-line bg-white px-2.5 text-xs font-semibold text-ink hover:bg-surface"
                            onClick={() => setOccupantEditing(room)}
                          >
                            <Users className="size-3.5" aria-hidden="true" />
                            Penghuni
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            aria-label={`Edit kamar ${room.nomor}`}
                            className="h-8 w-8 rounded-lg border-line bg-white p-0 text-ink hover:bg-surface"
                            onClick={() => setRoomEditing(room)}
                          >
                            <Pencil className="size-3.5" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            aria-label={`Hapus kamar ${room.nomor}`}
                            className="h-8 w-8 rounded-lg border-danger/30 bg-white p-0 text-danger hover:bg-danger/10 hover:text-danger"
                            onClick={() => setRoomToDelete(room)}
                          >
                            <Trash2 className="size-3.5" aria-hidden="true" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>

        {/* Mobile Room Cards */}
        <div className="divide-y divide-line lg:hidden">
          {filteredRooms.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-ink-muted">
              {rooms.length === 0
                ? "Belum ada data kamar. Klik Tambah Kamar untuk memulai."
                : "Tidak ada kamar yang cocok dengan filter pencarian."}
            </div>
          ) : (
            filteredRooms.map((room) => {
              const isFull = room.kapasitas > 0 && room.penghuni.length >= room.kapasitas;
              const floorText =
                room.lantai !== null && room.lantai !== undefined && String(room.lantai).trim()
                  ? `Lantai ${room.lantai}`
                  : "Lantai belum diatur";
              const occupantList = room.penghuni
                .map((id) => pesertaById.get(id))
                .filter((p): p is PesertaOption => Boolean(p));

              return (
                <div key={room.id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-green-100/60 text-brand-green-text">
                        <BedDouble className="size-4" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="font-heading text-sm font-bold text-primary">
                          Kamar {room.nomor}
                        </p>
                        <p className="text-xs text-ink-muted">{floorText}</p>
                      </div>
                    </div>
                    <span
                      className={
                        isFull
                          ? "inline-flex shrink-0 items-center rounded-full bg-green-100/70 px-2.5 py-1 text-xs font-semibold text-brand-green-text"
                          : "inline-flex shrink-0 items-center rounded-full bg-gold-100/80 px-2.5 py-1 text-xs font-semibold text-brand-gold-text"
                      }
                    >
                      {room.penghuni.length}/{room.kapasitas} {isFull ? "Penuh" : "Tersedia"}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                      Daftar Penghuni
                    </p>
                    {occupantList.length === 0 ? (
                      <p className="text-xs italic text-ink-muted">Belum ada penghuni</p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {occupantList.map((p) => (
                          <span
                            key={p.id}
                            className="inline-flex items-center rounded-lg border border-line bg-surface px-2 py-0.5 text-xs font-medium text-ink"
                          >
                            {p.nama}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-9 flex-1 gap-1.5 rounded-xl border-line bg-white text-xs font-semibold text-ink hover:bg-surface"
                      onClick={() => setOccupantEditing(room)}
                    >
                      <Users className="size-3.5" aria-hidden="true" />
                      Kelola Penghuni
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      aria-label={`Edit kamar ${room.nomor}`}
                      className="h-9 w-9 shrink-0 rounded-xl border-line bg-white p-0 text-ink hover:bg-surface"
                      onClick={() => setRoomEditing(room)}
                    >
                      <Pencil className="size-3.5" aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      aria-label={`Hapus kamar ${room.nomor}`}
                      className="h-9 w-9 shrink-0 rounded-xl border-danger/30 bg-white p-0 text-danger hover:bg-danger/10 hover:text-danger"
                      onClick={() => setRoomToDelete(room)}
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {occupantEditing && (
        <OccupantsDialog
          key={occupantEditing.id}
          room={occupantEditing}
          peserta={peserta}
          onClose={() => setOccupantEditing(null)}
        />
      )}

      {roomEditing && (
        <ContentFormDialog
          key={roomEditing === "new" ? "new-room" : roomEditing.id}
          kind="room"
          row={roomEditing === "new" ? null : roomEditing}
          onClose={() => setRoomEditing(null)}
          onSaved={() => {
            setRoomEditing(null);
            router.refresh();
          }}
        />
      )}

      <Dialog open={Boolean(roomToDelete)} onOpenChange={(open) => !open && setRoomToDelete(null)}>
        <DialogContent className="max-w-md rounded-3xl p-6">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-heading text-lg font-bold text-danger">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              Hapus Kamar?
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed text-ink-muted">
              <strong className="text-ink">
                {roomToDelete ? `Kamar ${roomToDelete.nomor}` : ""}
              </strong>{" "}
              akan dihapus permanen beserta daftar penghuninya dari halaman publik.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
            <Button
              type="button"
              variant="outline"
              className="h-11 rounded-xl"
              onClick={() => setRoomToDelete(null)}
            >
              Batal
            </Button>
            <Button
              type="button"
              className="h-11 gap-2 rounded-xl bg-danger text-white hover:bg-danger/90"
              onClick={confirmDeleteRoom}
              disabled={isDeleting}
            >
              {isDeleting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              )}
              Ya, hapus
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminPage>
  );
}

function OccupantsDialog({ room, peserta, onClose }: { room: RoomData; peserta: PesertaOption[]; onClose: () => void }) {
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>(room.penghuni);
  const [query, setQuery] = useState("");
  const [isPending, startTransition] = useTransition();
  const byId = useMemo(() => new Map(peserta.map((p) => [p.id, p])), [peserta]);
  const full = selected.length >= room.kapasitas;

  const options = useMemo(() => {
    const q = query.trim().toLowerCase();
    return peserta
      .filter((p) => !selected.includes(p.id) && (p.roomId === null || p.roomId === room.id))
      .filter((p) => !q || p.nama.toLowerCase().includes(q) || p.wilayah.toLowerCase().includes(q))
      .slice(0, 50);
  }, [peserta, selected, query, room.id]);

  const save = () => startTransition(async () => {
    const res = await setRoomOccupants({ roomId: room.id, profileIds: selected });
    if (!res.success) return void toast.error(res.error);
    toast.success(`Penghuni kamar ${room.nomor} disimpan.`);
    onClose();
    router.refresh();
  });

  return (
    <Dialog open onOpenChange={(open) => !open && !isPending && onClose()}>
      <DialogContent className="max-h-[90svh] max-w-lg overflow-y-auto rounded-3xl p-6">
        <DialogHeader>
          <DialogTitle className="font-heading text-lg font-bold text-primary">Penghuni kamar {room.nomor}</DialogTitle>
          <DialogDescription className="text-xs text-ink-muted">
            Pilih dari akun (semua role kecuali user) yang belum punya kamar. Kapasitas {room.kapasitas} orang.
          </DialogDescription>
        </DialogHeader>

        <ul className="space-y-2">
          {selected.length === 0 && <li className="text-sm text-ink-muted">Belum ada penghuni.</li>}
          {selected.map((id) => {
            const p = byId.get(id);
            return (
              <li key={id} className="flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2">
                <span className="min-w-0 text-sm">
                  <span className="font-medium text-ink">{p?.nama ?? "Peserta"}</span>
                  <span className="block text-xs text-ink-muted">{p?.wilayah ?? "-"}</span>
                </span>
                <Button type="button" variant="ghost" size="sm" className="gap-1.5 text-danger" onClick={() => setSelected((s) => s.filter((x) => x !== id))}>
                  <UserMinus className="size-3.5" aria-hidden="true" />
                  Lepas
                </Button>
              </li>
            );
          })}
        </ul>

        <div className="space-y-2">
          <Label htmlFor="cari-peserta">Tambah penghuni</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
            <Input id="cari-peserta" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari nama atau wilayah" className="h-11 rounded-xl pl-9" disabled={full} />
          </div>
          {full ? (
            <p className="text-xs text-ink-muted">Kamar sudah penuh. Lepas penghuni atau naikkan kapasitas kamar.</p>
          ) : (
            <ul className="max-h-56 space-y-1 overflow-y-auto">
              {options.length === 0 && <li className="py-2 text-sm text-ink-muted">Tidak ada akun yang tersedia.</li>}
              {options.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-secondary"
                    onClick={() => { setSelected((s) => [...s, p.id]); setQuery(""); }}
                  >
                    <span className="min-w-0">
                      <span className="font-medium text-ink">{p.nama}</span>
                      <span className="block text-xs text-ink-muted">{p.wilayah}</span>
                    </span>
                    <UserPlus className="size-4 shrink-0 text-primary" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <DialogFooter className="pt-2">
          <Button type="button" variant="outline" className="h-11 rounded-xl" onClick={onClose} disabled={isPending}>Batal</Button>
          <Button type="button" className="h-11 gap-2 rounded-xl" onClick={save} disabled={isPending}>
            {isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Simpan penghuni
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Kontak panitia akomodasi ("Ada kendala kamar? Hubungi …"). */
export function HotelContactForm({ initial }: { initial: { nama: string; whatsapp: string } | null }) {
  const router = useRouter();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [isPending, startTransition] = useTransition();
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await saveHotelContact(fd);
      if (!res.success) { setErrors(res.fieldErrors ?? {}); return void toast.error(res.error); }
      setErrors({});
      toast.success("Kontak akomodasi disimpan.");
      router.refresh();
    });
  };
  return (
    <section className="rounded-2xl border border-line bg-white p-5 shadow-2xs">
      <div className="mb-4 flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-green-100/60 text-brand-green-text">
          <Phone className="size-5" aria-hidden="true" />
        </span>
        <div className="space-y-0.5">
          <h2 className="font-heading text-base font-bold text-primary">Kontak Akomodasi</h2>
          <p className="text-xs text-ink-muted">
            Kontak panitia yang tampil di halaman publik informasi kamar.
          </p>
        </div>
      </div>

      <form onSubmit={submit} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="kontak-nama" className="text-xs font-semibold text-ink">
            Nama Kontak
          </Label>
          <Input
            id="kontak-nama"
            name="nama"
            defaultValue={initial?.nama ?? ""}
            placeholder="Contoh: Panitia Akomodasi"
            className="h-10 rounded-xl border-line"
            aria-invalid={Boolean(errors.nama) || undefined}
          />
          {errors.nama && <p className="text-xs text-danger">{errors.nama}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="kontak-wa" className="text-xs font-semibold text-ink">
            No WhatsApp
          </Label>
          <Input
            id="kontak-wa"
            name="whatsapp"
            inputMode="tel"
            defaultValue={initial?.whatsapp ?? ""}
            placeholder="6281234567890"
            className="h-10 rounded-xl border-line"
            aria-invalid={Boolean(errors.whatsapp) || undefined}
          />
          {errors.whatsapp && <p className="text-xs text-danger">{errors.whatsapp}</p>}
        </div>

        <Button
          type="submit"
          className="h-10 w-full gap-2 rounded-xl font-semibold shadow-2xs"
          disabled={isPending}
        >
          {isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          Simpan Kontak
        </Button>
      </form>
    </section>
  );
}
