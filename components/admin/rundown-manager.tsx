"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertTriangle,
  CalendarDays,
  Loader2,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  deleteRundownDayAction,
  deleteRundownItemAction,
  saveRundownDayAction,
  saveRundownItemAction,
} from "@/app/(admin)/kelola-konten/rundown/actions";
import type {
  FieldErrors,
  RundownDayView,
  RundownItemView,
  RundownPicItem,
} from "@/lib/content/schema";

interface RundownManagerProps {
  days: RundownDayView[];
}

export function RundownManager({ days }: RundownManagerProps) {
  const router = useRouter();
  const [selectedDayId, setSelectedDayId] = useState<number | null>(days[0]?.id ?? null);
  const [dayModal, setDayModal] = useState<RundownDayView | "new" | null>(null);
  const [dayToDelete, setDayToDelete] = useState<RundownDayView | null>(null);
  const [itemModal, setItemModal] = useState<{ dayId: number; item: RundownItemView | null } | null>(null);
  const [itemToDelete, setItemToDelete] = useState<RundownItemView | null>(null);
  const [isPending, startTransition] = useTransition();

  const activeDay = days.find((d) => d.id === selectedDayId) ?? days[0] ?? null;

  const confirmDeleteDay = () => {
    if (!dayToDelete) return;
    startTransition(async () => {
      const res = await deleteRundownDayAction(dayToDelete.id);
      if (!res.success) return void toast.error(res.error);
      toast.success(`${dayToDelete.label} dihapus.`);
      setDayToDelete(null);
      if (selectedDayId === dayToDelete.id) setSelectedDayId(null);
      router.refresh();
    });
  };

  const confirmDeleteItem = () => {
    if (!itemToDelete) return;
    startTransition(async () => {
      const res = await deleteRundownItemAction(itemToDelete.id);
      if (!res.success) return void toast.error(res.error);
      toast.success("Agenda dihapus.");
      setItemToDelete(null);
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white p-4 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2">
          {days.map((day) => {
            const active = activeDay?.id === day.id;
            return (
              <button
                key={day.id}
                type="button"
                onClick={() => setSelectedDayId(day.id)}
                className={cn(
                  "inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors",
                  active
                    ? "border-primary bg-primary text-white shadow-2xs"
                    : "border-line bg-secondary/40 text-primary hover:bg-secondary",
                )}
              >
                <span>{day.label}</span>
                <span
                  className={cn(
                    "rounded-md px-1.5 py-0.5 text-[10px] font-bold tabular-nums",
                    active ? "bg-white/20 text-white" : "bg-white text-ink-muted",
                  )}
                >
                  {day.items.length}
                </span>
              </button>
            );
          })}
        </div>
        <Button type="button" className="h-10 gap-2 rounded-xl" onClick={() => setDayModal("new")}>
          <Plus className="size-4" aria-hidden="true" />
          Tambah Hari
        </Button>
      </div>

      {!activeDay ? (
        <div className="rounded-3xl border border-dashed border-line bg-white p-10 text-center">
          <CalendarDays className="mx-auto size-10 text-brand-green-text/60" aria-hidden="true" />
          <h2 className="mt-3 font-heading text-lg font-bold text-primary">Belum Ada Hari Rundown</h2>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-ink-muted">
            Wilayah ini belum memiliki jadwal acara. Klik tombol <strong>Tambah Hari</strong> untuk mulai menambahkan Hari 1, Hari 2, dan seterusnya sesuai durasi rapat wilayah Anda.
          </p>
        </div>
      ) : (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <h2 className="font-heading text-lg font-bold text-primary">
                {activeDay.label}{" "}
                <span className="text-sm font-normal text-ink-muted">
                  (Hari ke-{activeDay.dayNumber}
                  {activeDay.tanggal ? ` · ${activeDay.tanggal}` : ""} · {activeDay.items.length} agenda)
                </span>
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-10 gap-1.5 rounded-xl"
                onClick={() => setDayModal(activeDay)}
              >
                <Pencil className="size-3.5" aria-hidden="true" />
                Edit Hari
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-10 gap-1.5 rounded-xl text-danger hover:bg-danger/10 hover:text-danger"
                onClick={() => setDayToDelete(activeDay)}
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
                Hapus Hari
              </Button>
              <Button
                type="button"
                className="h-10 gap-2 rounded-xl"
                onClick={() => setItemModal({ dayId: activeDay.id, item: null })}
              >
                <Plus className="size-4" aria-hidden="true" />
                Tambah Agenda
              </Button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-line bg-white shadow-sm">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">Urut</TableHead>
                  <TableHead className="w-36">Waktu</TableHead>
                  <TableHead>Agenda &amp; Bagian</TableHead>
                  <TableHead className="hidden md:table-cell">PIC / Narasumber</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {activeDay.items.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="py-10 text-center text-sm text-ink-muted">
                      Belum ada agenda pada {activeDay.label}. Klik <strong>Tambah Agenda</strong> untuk mengisi jadwal.
                    </TableCell>
                  </TableRow>
                ) : (
                  activeDay.items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-mono text-xs text-ink-muted tabular-nums">
                        {item.urutan}
                      </TableCell>
                      <TableCell className="font-mono text-xs font-semibold text-primary whitespace-nowrap">
                        {item.time}
                      </TableCell>
                      <TableCell className="max-w-md">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {item.section && (
                              <Badge variant="outline" className="text-[10px] font-medium">
                                {item.section}
                              </Badge>
                            )}
                            {item.core && (
                              <Badge className="gap-1 border-brand-gold/40 bg-gold-50 text-[10px] font-semibold text-brand-gold-text">
                                <Sparkles className="size-2.5" aria-hidden="true" />
                                Inti Acara
                              </Badge>
                            )}
                          </div>
                          <p className="font-medium text-ink">{item.title}</p>
                          {item.note && <p className="text-xs text-ink-muted">{item.note}</p>}
                        </div>
                      </TableCell>
                      <TableCell className="hidden max-w-xs md:table-cell">
                        {item.pic && item.pic.length > 0 ? (
                          <ul className="space-y-0.5 text-xs text-ink-muted">
                            {item.pic.map((p, idx) => (
                              <li key={`${idx}-${p.name}`} className="truncate">
                                {p.role ? <span className="font-semibold text-primary">{p.role}: </span> : null}
                                {p.name}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <span className="text-xs text-ink-muted">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="gap-1.5 rounded-lg"
                            onClick={() => setItemModal({ dayId: activeDay.id, item })}
                          >
                            <Pencil className="size-3.5" aria-hidden="true" />
                            Edit
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="gap-1 rounded-lg text-danger hover:bg-danger/10 hover:text-danger"
                            onClick={() => setItemToDelete(item)}
                          >
                            <Trash2 className="size-3.5" aria-hidden="true" />
                            <span className="sr-only sm:not-sr-only">Hapus</span>
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </section>
      )}

      {dayModal && (
        <DayFormDialog
          key={dayModal === "new" ? "new-day" : `edit-day-${dayModal.id}`}
          day={dayModal === "new" ? null : dayModal}
          nextDayNumber={(days.reduce((max, d) => Math.max(max, d.dayNumber), 0)) + 1}
          nextUrutan={(days.reduce((max, d) => Math.max(max, d.urutan), 0)) + 1}
          onClose={() => setDayModal(null)}
          onSaved={() => {
            setDayModal(null);
            router.refresh();
          }}
        />
      )}

      {itemModal && (
        <ItemFormDialog
          key={itemModal.item ? `edit-item-${itemModal.item.id}` : `new-item-${itemModal.dayId}`}
          dayId={itemModal.dayId}
          item={itemModal.item}
          nextUrutan={
            ((days.find((d) => d.id === itemModal.dayId)?.items.reduce((m, it) => Math.max(m, it.urutan), 0)) ?? 0) + 1
          }
          onClose={() => setItemModal(null)}
          onSaved={() => {
            setItemModal(null);
            router.refresh();
          }}
        />
      )}

      <Dialog open={Boolean(dayToDelete)} onOpenChange={(open) => !open && setDayToDelete(null)}>
        <DialogContent className="max-w-md rounded-3xl p-6">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-heading text-lg font-bold text-danger">
              <AlertTriangle className="size-5" aria-hidden="true" />
              Hapus {dayToDelete?.label}?
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed text-ink-muted">
              Seluruh <strong>{dayToDelete?.items.length ?? 0} agenda</strong> di dalam {dayToDelete?.label} akan ikut terhapus permanen.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4 flex items-center justify-end gap-2">
            <Button type="button" variant="outline" className="h-11 rounded-xl" onClick={() => setDayToDelete(null)}>
              Batal
            </Button>
            <Button
              type="button"
              className="h-11 gap-2 rounded-xl bg-danger text-white hover:bg-danger/90"
              onClick={confirmDeleteDay}
              disabled={isPending}
            >
              {isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Trash2 className="size-4" aria-hidden="true" />}
              Ya, Hapus Hari
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(itemToDelete)} onOpenChange={(open) => !open && setItemToDelete(null)}>
        <DialogContent className="max-w-md rounded-3xl p-6">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-heading text-lg font-bold text-danger">
              <AlertTriangle className="size-5" aria-hidden="true" />
              Hapus agenda?
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed text-ink-muted">
              Agenda <strong className="text-ink">{itemToDelete?.title}</strong> akan dihapus permanen.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4 flex items-center justify-end gap-2">
            <Button type="button" variant="outline" className="h-11 rounded-xl" onClick={() => setItemToDelete(null)}>
              Batal
            </Button>
            <Button
              type="button"
              className="h-11 gap-2 rounded-xl bg-danger text-white hover:bg-danger/90"
              onClick={confirmDeleteItem}
              disabled={isPending}
            >
              {isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Trash2 className="size-4" aria-hidden="true" />}
              Ya, Hapus
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function DayFormDialog({
  day,
  nextDayNumber,
  nextUrutan,
  onClose,
  onSaved,
}: {
  day: RundownDayView | null;
  nextDayNumber: number;
  nextUrutan: number;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [dayNumber, setDayNumber] = useState(String(day?.dayNumber ?? Math.min(30, nextDayNumber)));
  const [label, setLabel] = useState(day?.label ?? `Hari ${Math.min(30, nextDayNumber)}`);
  const [tanggal, setTanggal] = useState(day?.tanggal ?? "");
  const [urutan, setUrutan] = useState(String(day?.urutan ?? nextUrutan));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [isPending, startTransition] = useTransition();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveRundownDayAction({
        ...(day ? { id: day.id } : {}),
        dayNumber: Number(dayNumber),
        label,
        tanggal: tanggal || null,
        urutan: Number(urutan) || 0,
      });
      if (!res.success) {
        setErrors(res.fieldErrors ?? {});
        toast.error(res.error);
        return;
      }
      toast.success(day ? "Hari rundown diperbarui." : "Hari rundown ditambahkan.");
      onSaved();
    });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !isPending && onClose()}>
      <DialogContent className="max-w-md rounded-3xl p-6">
        <DialogHeader>
          <DialogTitle className="font-heading text-lg font-bold text-primary">
            {day ? `Edit ${day.label}` : "Tambah Hari Rundown"}
          </DialogTitle>
          <DialogDescription className="text-xs text-ink-muted">
            Anda bebas menambah atau mengurangi jumlah hari kegiatan sesuai kebutuhan wilayah.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="day-number">Hari Ke- *</Label>
              <Input
                id="day-number"
                type="number"
                min={1}
                max={30}
                value={dayNumber}
                onChange={(e) => setDayNumber(e.target.value)}
                className="h-11 rounded-xl"
              />
              {errors.dayNumber && <p className="text-xs text-danger">{errors.dayNumber}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="day-order">Urutan Tampil</Label>
              <Input
                id="day-order"
                type="number"
                min={0}
                value={urutan}
                onChange={(e) => setUrutan(e.target.value)}
                className="h-11 rounded-xl"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="day-label">Label Tab *</Label>
            <Input
              id="day-label"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Hari 1"
              className="h-11 rounded-xl"
            />
            {errors.label && <p className="text-xs text-danger">{errors.label}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="day-date">Tanggal (Opsional)</Label>
            <Input
              id="day-date"
              type="date"
              value={tanggal}
              onChange={(e) => setTanggal(e.target.value)}
              className="h-11 rounded-xl"
            />
            <p className="text-[11px] text-ink-muted">
              Kosongkan agar tanggal dihitung otomatis dari tanggal mulai di Pengaturan.
            </p>
            {errors.tanggal && <p className="text-xs text-danger">{errors.tanggal}</p>}
          </div>

          <DialogFooter className="flex items-center justify-end gap-2 pt-2">
            <Button type="button" variant="outline" className="h-11 rounded-xl" onClick={onClose} disabled={isPending}>
              Batal
            </Button>
            <Button type="submit" className="h-11 gap-2 rounded-xl" disabled={isPending}>
              {isPending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
              Simpan
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ItemFormDialog({
  dayId,
  item,
  nextUrutan,
  onClose,
  onSaved,
}: {
  dayId: number;
  item: RundownItemView | null;
  nextUrutan: number;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [waktu, setWaktu] = useState(item?.time ?? "");
  const [judul, setJudul] = useState(item?.title ?? "");
  const [section, setSection] = useState(item?.section ?? "");
  const [note, setNote] = useState(item?.note ?? "");
  const [detailsText, setDetailsText] = useState((item?.details ?? []).join("\n"));
  const [pics, setPics] = useState<RundownPicItem[]>(
    item?.pic && item.pic.length > 0 ? item.pic : [{ role: "", name: "" }],
  );
  const [isCore, setIsCore] = useState(Boolean(item?.core));
  const [urutan, setUrutan] = useState(String(item?.urutan ?? nextUrutan));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [isPending, startTransition] = useTransition();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const details = detailsText
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    const cleanedPics = pics
      .map((p) => ({ role: p.role?.trim() || undefined, name: p.name.trim() }))
      .filter((p) => p.name.length > 0);

    startTransition(async () => {
      const res = await saveRundownItemAction({
        ...(item ? { id: item.id } : {}),
        dayId,
        waktu,
        judul,
        section: section.trim() || null,
        note: note.trim() || null,
        details,
        pic: cleanedPics,
        isCore,
        urutan: Number(urutan) || 0,
      });
      if (!res.success) {
        setErrors(res.fieldErrors ?? {});
        toast.error(res.error);
        return;
      }
      toast.success(item ? "Agenda diperbarui." : "Agenda ditambahkan.");
      onSaved();
    });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !isPending && onClose()}>
      <DialogContent className="max-h-[90svh] max-w-xl overflow-y-auto rounded-3xl p-6">
        <DialogHeader>
          <DialogTitle className="font-heading text-lg font-bold text-primary">
            {item ? "Edit Agenda Rundown" : "Tambah Agenda Rundown"}
          </DialogTitle>
          <DialogDescription className="text-xs text-ink-muted">
            Perubahan langsung tampil di tab rundown beranda wilayah Anda.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="item-waktu">Waktu *</Label>
              <Input
                id="item-waktu"
                value={waktu}
                onChange={(e) => setWaktu(e.target.value)}
                placeholder="08.00 - 09.30"
                className="h-11 rounded-xl"
              />
              {errors.waktu && <p className="text-xs text-danger">{errors.waktu}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="item-urutan">Urutan Tampil</Label>
              <Input
                id="item-urutan"
                type="number"
                min={0}
                value={urutan}
                onChange={(e) => setUrutan(e.target.value)}
                className="h-11 rounded-xl"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="item-judul">Judul Agenda *</Label>
            <Input
              id="item-judul"
              value={judul}
              onChange={(e) => setJudul(e.target.value)}
              placeholder="Pembukaan & Sambutan Ketua Perwakilan"
              className="h-11 rounded-xl"
            />
            {errors.judul && <p className="text-xs text-danger">{errors.judul}</p>}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="item-section">Bagian / Kelompok (Opsional)</Label>
              <Input
                id="item-section"
                value={section}
                onChange={(e) => setSection(e.target.value)}
                placeholder="Pembukaan"
                className="h-11 rounded-xl"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="item-note">Catatan Singkat (Opsional)</Label>
              <Input
                id="item-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Seluruh peserta wajib hadir"
                className="h-11 rounded-xl"
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-line px-3.5 py-2.5 text-sm">
            <input
              type="checkbox"
              checked={isCore}
              onChange={(e) => setIsCore(e.target.checked)}
              className="size-4 accent-primary"
            />
            <span className="font-medium text-primary">Tandai sebagai Inti Acara (❖)</span>
          </label>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>PIC / Narasumber (Opsional)</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 gap-1 rounded-lg text-xs"
                onClick={() => setPics((prev) => [...prev, { role: "", name: "" }])}
                disabled={pics.length >= 20}
              >
                <Plus className="size-3.5" aria-hidden="true" />
                Tambah PIC
              </Button>
            </div>
            <div className="space-y-2">
              {pics.map((p, idx) => (
                <div key={idx} className="flex flex-col gap-2 rounded-xl border border-line p-2.5 sm:flex-row sm:items-center">
                  <Input
                    value={p.role ?? ""}
                    onChange={(e) =>
                      setPics((prev) => prev.map((row, j) => (j === idx ? { ...row, role: e.target.value } : row)))
                    }
                    placeholder="Peran (mis. Narasumber / MC)"
                    className="h-10 rounded-lg sm:w-44"
                  />
                  <Input
                    value={p.name}
                    onChange={(e) =>
                      setPics((prev) => prev.map((row, j) => (j === idx ? { ...row, name: e.target.value } : row)))
                    }
                    placeholder="Nama penanggung jawab"
                    className="h-10 flex-1 rounded-lg"
                  />
                  {pics.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-9 shrink-0 rounded-lg text-danger"
                      onClick={() => setPics((prev) => prev.filter((_, j) => j !== idx))}
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="item-details">Sub-poin Detail (Opsional, 1 baris per poin)</Label>
            <Textarea
              id="item-details"
              rows={3}
              value={detailsText}
              onChange={(e) => setDetailsText(e.target.value)}
              placeholder={"Poin pembahasan 1\nPoin pembahasan 2"}
            />
          </div>

          <DialogFooter className="flex items-center justify-end gap-2 pt-2">
            <Button type="button" variant="outline" className="h-11 rounded-xl" onClick={onClose} disabled={isPending}>
              Batal
            </Button>
            <Button type="submit" className="h-11 gap-2 rounded-xl" disabled={isPending}>
              {isPending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
              Simpan
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
