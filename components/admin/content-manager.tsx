"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AlertTriangle, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CONTENT_KINDS, rowToFormValues, type ContentKind, type FieldConfig } from "@/lib/content/admin-config";
import Image from "next/image";
import { CONTENT_IMAGE_MAX_BYTES, CONTENT_IMAGE_MIME, contentImageUrl, type ContentResult, type FieldErrors, type NotulaSesi } from "@/lib/content/schema";
import { deleteContent, saveContent } from "@/app/(admin)/kelola-konten/actions";
import { IMAGE_ACCEPT, UNREADABLE_IMAGE, shrinkImage } from "@/lib/shrink-image";

export type ContentRowData = Record<string, unknown> & { id: number };

/** Tabel + dialog tambah/edit/hapus untuk satu jenis konten (lihat CONTENT_KINDS). */
export function ContentManager({
  kind,
  rows,
  renderActions,
  createHref,
  editHrefTemplate,
}: {
  kind: ContentKind;
  rows: ContentRowData[];
  /** Aksi tambahan per baris (mis. "Edit penghuni" pada kamar). */
  renderActions?: (row: ContentRowData) => React.ReactNode;
  /** Jika diisi, tombol "Tambah ..." menavigasi ke halaman terpisah alih-alih membuka dialog. */
  createHref?: string;
  /** Jika diisi, template URL edit per baris (mis. "/kelola-konten/notula-rapat/[id]/edit"). */
  editHrefTemplate?: string;
}) {
  const cfg = CONTENT_KINDS[kind];
  const router = useRouter();
  const [editing, setEditing] = useState<ContentRowData | "new" | null>(null);
  const [toDelete, setToDelete] = useState<ContentRowData | null>(null);
  const [isPending, startTransition] = useTransition();

  const confirmDelete = () => {
    if (!toDelete) return;
    startTransition(async () => {
      const res = await deleteContent(kind, toDelete.id);
      if (!res.success) return void toast.error(res.error);
      toast.success(`${cfg.title} dihapus.`);
      setToDelete(null);
      router.refresh();
    });
  };

  const labelColumn = cfg.columns.find((c) => c.type !== "image")?.name ?? "";
  const label = (row: ContentRowData) => String(row[labelColumn] ?? row.judul ?? row.nomor ?? "");

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-heading text-lg font-semibold text-primary">
          {cfg.title} <span className="text-sm font-normal text-ink-muted">({rows.length})</span>
        </h2>
        {createHref ? (
          <Link href={createHref} className={buttonVariants({ className: "h-10 gap-2 rounded-xl" })}>
            <Plus className="size-4" aria-hidden="true" />
            Tambah {cfg.singular}
          </Link>
        ) : (
          <Button type="button" className="h-10 gap-2 rounded-xl" onClick={() => setEditing("new")}>
            <Plus className="size-4" aria-hidden="true" />
            Tambah {cfg.singular}
          </Button>
        )}
      </div>

      <div className="overflow-x-auto rounded-lg border border-line bg-white shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              {cfg.columns.map((c) => <TableHead key={c.name}>{c.label}</TableHead>)}
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={cfg.columns.length + 1} className="py-8 text-center text-sm text-ink-muted">
                  Belum ada data.
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => {
                const values = rowToFormValues(row);
                return (
                  <TableRow key={row.id}>
                    {cfg.columns.map((c) =>
                      c.type === "image" ? (
                        <TableCell key={c.name}>
                          {values[c.name] ? (
                            <Image
                              src={contentImageUrl(values[c.name])}
                              alt={`Sampul ${label(row)}`}
                              width={80}
                              height={56}
                              sizes="80px"
                              className="h-14 w-20 rounded-md border border-line object-cover"
                            />
                          ) : (
                            <span className="text-ink-muted">-</span>
                          )}
                        </TableCell>
                      ) : (
                        <TableCell key={c.name} className="max-w-xs truncate">{values[c.name] || "-"}</TableCell>
                      ),
                    )}
                    <TableCell>
                      <div className="flex flex-wrap justify-end gap-2">
                        {renderActions?.(row)}
                        {editHrefTemplate ? (
                          <Link
                            href={editHrefTemplate.replace("[id]", String(row.id))}
                            className={buttonVariants({ variant: "outline", size: "sm", className: "gap-1.5 rounded-lg" })}
                          >
                            <Pencil className="size-3.5" aria-hidden="true" />
                            Edit
                          </Link>
                        ) : (
                          <Button type="button" variant="outline" size="sm" className="gap-1.5 rounded-lg" onClick={() => setEditing(row)}>
                            <Pencil className="size-3.5" aria-hidden="true" />
                            Edit
                          </Button>
                        )}
                        <Button type="button" variant="outline" size="sm" className="gap-1.5 rounded-lg text-danger" onClick={() => setToDelete(row)}>
                          <Trash2 className="size-3.5" aria-hidden="true" />
                          Hapus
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

      {editing && (
        <ContentFormDialog
          key={editing === "new" ? "new" : editing.id}
          kind={kind}
          row={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); router.refresh(); }}
        />
      )}

      <Dialog open={Boolean(toDelete)} onOpenChange={(open) => !open && setToDelete(null)}>
        <DialogContent className="max-w-md rounded-3xl p-6">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-heading text-lg font-bold text-danger">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              Hapus {cfg.singular}?
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed text-ink-muted">
              <strong className="text-ink">{toDelete ? label(toDelete) : ""}</strong> akan dihapus permanen dari halaman publik.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4 flex items-center justify-end gap-2">
            <Button type="button" variant="outline" className="h-11 rounded-xl" onClick={() => setToDelete(null)}>Batal</Button>
            <Button type="button" className="h-11 gap-2 rounded-xl bg-danger text-white hover:bg-danger/90" onClick={confirmDelete} disabled={isPending}>
              {isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Trash2 className="h-4 w-4" aria-hidden="true" />}
              Ya, hapus
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function ContentFormDialog({
  kind, row, onClose, onSaved,
}: { kind: ContentKind; row: ContentRowData | null; onClose: () => void; onSaved: () => void }) {
  const cfg = CONTENT_KINDS[kind];
  const initial = row ? rowToFormValues(row) : {};
  const [errors, setErrors] = useState<FieldErrors>({});
  const [isPending, startTransition] = useTransition();

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    if (row) fd.set("id", String(row.id));
    startTransition(async () => {
      // Foto dari HP sering 3–8 MB, di atas batas body Server Action: perkecil dulu di browser.
      for (const f of cfg.fields) {
        if (f.type !== "image") continue;
        const file = fd.get(f.name);
        if (!(file instanceof File) || file.size === 0) continue;
        try {
          fd.set(f.name, await shrinkImage(file, "sampul"));
        } catch (err) {
          // File asli hanya boleh dikirim bila formatnya sudah diterima server dan ukurannya pas.
          const serverReady = (CONTENT_IMAGE_MIME as readonly string[]).includes(file.type) && file.size <= CONTENT_IMAGE_MAX_BYTES;
          if (!serverReady) {
            const msg = file.size > CONTENT_IMAGE_MAX_BYTES && (CONTENT_IMAGE_MIME as readonly string[]).includes(file.type)
              ? "Gambar terlalu besar (maksimal 2 MB) dan tidak dapat diperkecil otomatis."
              : err instanceof Error ? err.message : UNREADABLE_IMAGE;
            setErrors({ [f.name]: msg });
            toast.error(msg);
            return;
          }
        }
      }
      const res: ContentResult = await saveContent(kind, fd);
      if (!res.success) {
        setErrors(res.fieldErrors ?? {});
        toast.error(res.error);
        return;
      }
      toast.success(row ? "Perubahan disimpan." : `${cfg.title} ditambahkan.`);
      onSaved();
    });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !isPending && onClose()}>
      <DialogContent className="max-h-[90svh] max-w-lg overflow-y-auto rounded-3xl p-6">
        <DialogHeader>
          <DialogTitle className="font-heading text-lg font-bold text-primary">
            {row ? `Edit ${cfg.singular}` : `Tambah ${cfg.singular}`}
          </DialogTitle>
          <DialogDescription className="text-xs text-ink-muted">Perubahan langsung tampil di halaman publik.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4" noValidate>
          {cfg.fields.map((f) => (
            <Field key={f.name} field={f} defaultValue={initial[f.name] ?? (f.name === "urutan" ? "0" : "")} error={errors[f.name]} isEdit={Boolean(row)} />
          ))}
          <DialogFooter className="flex items-center justify-end gap-2 pt-2">
            <Button type="button" variant="outline" className="h-11 rounded-xl" onClick={onClose} disabled={isPending}>Batal</Button>
            <Button type="submit" className="h-11 gap-2 rounded-xl" disabled={isPending}>
              {isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Simpan
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const EMPTY_SESI: NotulaSesi = { tema: "", pengisi: "", isi: "" };

function parseSesi(value: string): NotulaSesi[] {
  try {
    const arr: unknown = JSON.parse(value || "[]");
    if (Array.isArray(arr)) {
      return arr.map((s: Partial<NotulaSesi>) => ({ tema: s?.tema ?? "", pengisi: s?.pengisi ?? "", isi: s?.isi ?? "" }));
    }
  } catch { /* nilai lama tidak valid: mulai kosong */ }
  return [];
}

/** Daftar sesi berulang (Tema / Narasumber / Isi); dikirim sebagai JSON di satu input tersembunyi. */
export function SesiEditor({ name, defaultValue, invalid, describedBy }: { name: string; defaultValue: string; invalid: boolean; describedBy?: string }) {
  const [items, setItems] = useState<NotulaSesi[]>(() => {
    const parsed = parseSesi(defaultValue);
    return parsed.length ? parsed : [{ ...EMPTY_SESI }];
  });
  const update = (i: number, key: keyof NotulaSesi, v: string) =>
    setItems((prev) => prev.map((s, j) => (j === i ? { ...s, [key]: v } : s)));
  // Blok yang seluruhnya kosong tidak ikut disimpan.
  const filled = items.filter((s) => s.tema.trim() || s.pengisi.trim() || s.isi.trim());

  return (
    <div className="space-y-3">
      <input type="hidden" name={name} value={JSON.stringify(filled)} />
      {items.map((s, i) => {
        const base = `${name}-${i}`;
        return (
          <div key={i} className="space-y-3 rounded-2xl border border-line p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink-muted">Narasumber {i + 1}</span>
              {items.length > 1 && (
                <Button type="button" variant="ghost" size="sm" className="h-8 gap-1.5 rounded-lg text-danger"
                  onClick={() => setItems((prev) => prev.filter((_, j) => j !== i))}>
                  <Trash2 className="size-3.5" aria-hidden="true" />
                  Hapus
                </Button>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${base}-tema`}>Tema</Label>
              <Input id={`${base}-tema`} value={s.tema} onChange={(e) => update(i, "tema", e.target.value)}
                aria-invalid={invalid || undefined} aria-describedby={describedBy} className="h-11 rounded-xl" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${base}-pengisi`}>Narasumber</Label>
              <Input id={`${base}-pengisi`} value={s.pengisi} onChange={(e) => update(i, "pengisi", e.target.value)}
                aria-invalid={invalid || undefined} aria-describedby={describedBy} className="h-11 rounded-xl" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${base}-isi`}>Isi</Label>
              <Textarea id={`${base}-isi`} value={s.isi} onChange={(e) => update(i, "isi", e.target.value)} rows={4} />
            </div>
          </div>
        );
      })}
      <Button type="button" variant="outline" className="h-10 w-full gap-2 rounded-xl"
        onClick={() => setItems((prev) => [...prev, { ...EMPTY_SESI }])} disabled={items.length >= 50}>
        <Plus className="size-4" aria-hidden="true" />
        Tambah narasumber
      </Button>
    </div>
  );
}

const selectClass =
  "h-11 w-full rounded-xl border border-input bg-transparent px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export function Field({ field: f, defaultValue, error, isEdit }: { field: FieldConfig; defaultValue: string; error?: string; isEdit: boolean }) {
  const id = `field-${f.name}`;
  const common = { id, name: f.name, "aria-invalid": Boolean(error) || undefined, "aria-describedby": error || f.hint ? `${id}-desc` : undefined };
  let control: React.ReactNode;
  switch (f.type) {
    case "textarea":
    case "lines":
      control = <Textarea {...common} defaultValue={defaultValue} rows={f.type === "lines" ? 5 : 3} />;
      break;
    case "select":
      control = (
        <select {...common} defaultValue={defaultValue || f.options?.[0]} className={selectClass}>
          {f.options?.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      );
      break;
    case "image":
      control = <Input {...common} type="file" accept={IMAGE_ACCEPT} className="h-11 rounded-xl" />;
      break;
    case "sesi":
      control = <SesiEditor name={f.name} defaultValue={defaultValue} invalid={Boolean(error)} describedBy={common["aria-describedby"]} />;
      break;
    default:
      control = (
        <Input
          {...common}
          type={f.type === "number" ? "number" : f.type === "date" ? "date" : f.type === "url" ? "url" : "text"}
          inputMode={f.type === "number" ? "numeric" : undefined}
          defaultValue={defaultValue}
          placeholder={f.placeholder}
          className="h-11 rounded-xl"
        />
      );
  }
  if (f.type === "sesi") {
    return (
      <fieldset className="space-y-2" aria-describedby={common["aria-describedby"]}>
        <legend className="text-sm font-medium">{f.label}</legend>
        {(error || f.hint) && (
          <p id={`${id}-desc`} className={error ? "text-xs text-danger" : "text-xs text-ink-muted"}>{error ?? f.hint}</p>
        )}
        {control}
      </fieldset>
    );
  }
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>
        {f.label}
        {f.required && !(f.type === "image" && isEdit) && <span className="text-danger"> *</span>}
      </Label>
      {control}
      {(error || f.hint) && (
        <p id={`${id}-desc`} className={error ? "text-xs text-danger" : "text-xs text-ink-muted"}>{error ?? f.hint}</p>
      )}
    </div>
  );
}
