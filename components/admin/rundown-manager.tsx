"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertTriangle,
  CalendarDays,
  ExternalLink,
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
  publicHref?: string;
  tenantName?: string;
}

export function RundownManager({
  days,
  publicHref = "/#rundown",
  tenantName = "BMH Pusat",
}: RundownManagerProps) {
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
    <div className="space-y-5">
      {/* Page Header */}
      <header className="flex flex-col gap-3.5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="text-[11px] font-bold tracking-wider text-brand-green-text uppercase">
            Kelola Konten &bull; {tenantName}
          </p>
          <h1 className="font-heading text-2xl font-bold text-primary sm:text-[28px]">
            Rundown Acara
          </h1>
          <p className="hidden text-sm text-ink-muted sm:block">
            Susun jadwal acara per hari secara fleksibel sesuai kebutuhan wilayah.
          </p>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5">
          {activeDay && (
            <Button
              type="button"
              className="h-11 flex-1 gap-2 rounded-xl bg-primary px-4 text-xs font-semibold text-white hover:bg-brand-green-deep sm:order-2 sm:h-[42px] sm:flex-initial sm:px-5 sm:text-sm"
              onClick={() => setItemModal({ dayId: activeDay.id, item: null })}
            >
              <Plus className="size-4" aria-hidden="true" />
              <span>Tambah Agenda</span>
            </Button>
          )}
          <Link
            href={publicHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-line bg-white px-3.5 text-xs font-semibold text-primary shadow-2xs transition-colors hover:bg-secondary sm:order-1 sm:h-[42px] sm:px-4 sm:text-sm"
          >
            <span className="hidden sm:inline">Lihat Halaman Publik</span>
            <ExternalLink className="size-4 text-brand-green-text" aria-hidden="true" />
          </Link>
        </div>
      </header>

      {/* Mobile Day Tabs + Meta */}
      <div className="space-y-3 md:hidden">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {days.map((day) => {
            const active = activeDay?.id === day.id;
            return (
              <button
                key={day.id}
                type="button"
                onClick={() => setSelectedDayId(day.id)}
                className={cn(
                  "inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors",
                  active
                    ? "border-primary bg-primary text-white"
                    : "border-line bg-white text-primary"
                )}
              >
                <span>{day.label}</span>
                <span className="tabular-nums opacity-80">({day.items.length})</span>
              </button>
            );
          })}
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label="Tambah Hari"
            className="size-9 shrink-0 rounded-xl border-line bg-white"
            onClick={() => setDayModal("new")}
          >
            <Plus className="size-4 text-primary" aria-hidden="true" />
          </Button>
        </div>

        {activeDay && (
          <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
            <span>
              {activeDay.tanggal || `Hari ke-${activeDay.dayNumber}`} &bull; {activeDay.items.length} agenda
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setDayModal(activeDay)}
                className="font-semibold text-primary hover:underline"
              >
                Edit Hari
              </button>
              <button
                type="button"
                onClick={() => setDayToDelete(activeDay)}
                className="font-semibold text-danger hover:underline"
              >
                Hapus
              </button>
            </div>
          </div>
        )}
      </div>

      {!activeDay ? (
        <div className="rounded-2xl border border-dashed border-line bg-white p-10 text-center shadow-2xs">
          <CalendarDays className="mx-auto size-10 text-brand-green-text/60" aria-hidden="true" />
          <h2 className="mt-3 font-heading text-lg font-bold text-primary">Belum Ada Hari Rundown</h2>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-ink-muted">
            Wilayah ini belum memiliki jadwal acara. Klik tombol <strong>Tambah Hari</strong> untuk mulai menambahkan jadwal.
          </p>
          <Button type="button" className="mt-4 h-10 gap-2 rounded-xl" onClick={() => setDayModal("new")}>
            <Plus className="size-4" aria-hidden="true" />
            Tambah Hari
          </Button>
        </div>
      ) : (
        <>
          {/* Desktop Unified Card */}
          <div className="hidden overflow-hidden rounded-2xl border border-line bg-white shadow-2xs md:block">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
              <div className="flex flex-wrap items-center gap-2">
                {days.map((day) => {
                  const active = activeDay.id === day.id;
                  return (
                    <button
                      key={day.id}
                      type="button"
                      onClick={() => setSelectedDayId(day.id)}
                      className={cn(
                        "inline-flex h-9 cursor-pointer items-center gap-2 rounded-xl border px-3 text-xs font-semibold transition-colors",
                        active
                          ? "border-primary bg-primary text-white shadow-2xs"
                          : "border-line bg-surface text-primary hover:bg-secondary"
                      )}
                    >
                      <span>{day.label}</span>
                      <span
                        className={cn(
                          "rounded-md px-1.5 py-0.5 text-[10px] font-bold tabular-nums",
                          active ? "bg-white/20 text-brand-gold-soft" : "bg-white text-ink-muted"
                        )}
                      >
                        {day.items.length}
                      </span>
                    </button>
                  );
                })}
                <Button
                  type="button"
                  variant="outline"
                  className="h-9 gap-1.5 rounded-xl border-line bg-white px-3 text-xs font-semibold text-primary hover:bg-secondary"
                  onClick={() => setDayModal("new")}
                >
                  <Plus className="size-3.5" aria-hidden="true" />
                  Tambah Hari
                </Button>
              </div>

              <div className="flex items-center gap-2">
                <span className="mr-1 text-xs text-ink-muted">
                  {activeDay.tanggal ? `${activeDay.tanggal} • ` : `Hari ke-${activeDay.dayNumber} • `}
                  {activeDay.items.length} agenda
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-9 gap-1.5 rounded-xl border-line bg-white text-xs font-semibold text-primary hover:bg-secondary"
                  onClick={() => setDayModal(activeDay)}
                >
                  <Pencil className="size-3.5" aria-hidden="true" />
                  Edit Hari
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label={`Hapus ${activeDay.label}`}
                  className="size-9 rounded-xl border-red-200 bg-red-50/70 text-danger hover:bg-red-100 hover:text-danger"
                  onClick={() => setDayToDelete(activeDay)}
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                </Button>
              </div>
            </div>

            <Table>
              <TableHeader className="bg-surface">
                <TableRow className="border-line hover:bg-surface">
                  <TableHead className="w-16 text-center text-xs font-bold text-ink-muted">Urut</TableHead>
                  <TableHead className="w-36 text-xs font-bold text-ink-muted">Waktu</TableHead>
                  <TableHead className="text-xs font-bold text-ink-muted">Agenda &amp; Bagian</TableHead>
                  <TableHead className="text-xs font-bold text-ink-muted">PIC / Narasumber</TableHead>
                  <TableHead className="w-28 text-right text-xs font-bold text-ink-muted">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {activeDay.items.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="py-12 text-center text-sm text-ink-muted">
                      Belum ada agenda pada {activeDay.label}. Klik <strong>Tambah Agenda</strong> untuk mengisi jadwal.
                    </TableCell>
                  </TableRow>
                ) : (
                  activeDay.items.map((item) => (
                    <TableRow key={item.id} className="border-line hover:bg-surface/60">
                      <TableCell className="text-center">
                        <span className="inline-flex size-7 items-center justify-center rounded-lg bg-surface font-mono text-xs font-bold text-primary tabular-nums">
                          {item.urutan}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className="inline-flex rounded-lg border border-brand-green/25 bg-green-100/50 px-2.5 py-1 font-mono text-xs font-bold whitespace-nowrap text-primary">
                          {item.time}
                        </span>
                      </TableCell>
                      <TableCell className="max-w-md whitespace-normal">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {item.section && (
                              <Badge variant="outline" className="border-line bg-surface text-[10px] font-semibold text-ink-muted">
                                {item.section}
                              </Badge>
                            )}
                            {item.core && (
                              <Badge className="gap-1 border-brand-gold/40 bg-gold-100 text-[10px] font-semibold text-brand-gold-text hover:bg-gold-100">
                                <Sparkles className="size-2.5" aria-hidden="true" />
                                Inti Acara
                              </Badge>
                            )}
                          </div>
                          <p className="text-sm font-bold text-primary">{item.title}</p>
                          {item.note && <p className="text-xs text-ink-muted">{item.note}</p>}
                        </div>
                      </TableCell>
                      <TableCell className="max-w-xs whitespace-normal">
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
                        <div className="flex justify-end gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-8 gap-1.5 rounded-lg border-line bg-white px-2.5 text-xs font-semibold text-primary hover:bg-secondary"
                            onClick={() => setItemModal({ dayId: activeDay.id, item })}
                          >
                            <Pencil className="size-3" aria-hidden="true" />
                            Edit
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            className="size-8 rounded-lg bg-red-50/70 text-danger hover:bg-red-100 hover:text-danger"
                            onClick={() => setItemToDelete(item)}
                            aria-label={`Hapus agenda ${item.title}`}
                          >
                            <Trash2 className="size-3.5" aria-hidden="true" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {/* Mobile Timeline Cards */}
          <div className="space-y-2.5 md:hidden">
            {activeDay.items.length === 0 ? (
              <div className="rounded-2xl border border-line bg-white px-4 py-10 text-center text-xs text-ink-muted shadow-2xs">
                Belum ada agenda pada {activeDay.label}.
              </div>
            ) : (
              activeDay.items.map((item) => (
                <div key={item.id} className="space-y-2 rounded-2xl border border-line bg-white p-3.5 shadow-2xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex rounded-lg border border-brand-green/25 bg-green-100/50 px-2 py-0.5 font-mono text-[11px] font-bold text-primary">
                      {item.time}
                    </span>
                    {item.core ? (
                      <Badge className="gap-1 border-brand-gold/40 bg-gold-100 text-[10px] font-semibold text-brand-gold-text">
                        Inti Acara
                      </Badge>
                    ) : item.section ? (
                      <span className="text-[11px] font-medium text-ink-muted">{item.section}</span>
                    ) : null}
                  </div>

                  <div>
                    <p className="font-heading text-sm font-bold text-primary">{item.title}</p>
                    {item.note && <p className="mt-0.5 text-xs text-ink-muted">{item.note}</p>}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="truncate text-[11px] text-ink-muted">
                      {item.pic && item.pic.length > 0
                        ? `${item.pic[0].role ? `${item.pic[0].role}: ` : ""}${item.pic[0].name}`
                        : "Tanpa PIC"}
                    </span>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="size-8 rounded-lg text-primary hover:bg-secondary"
                        onClick={() => setItemModal({ dayId: activeDay.id, item })}
                        aria-label={`Edit agenda ${item.title}`}
                      >
                        <Pencil className="size-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="size-8 rounded-lg text-danger hover:bg-red-50"
                        onClick={() => setItemToDelete(item)}
                        aria-label={`Hapus agenda ${item.title}`}
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </>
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
