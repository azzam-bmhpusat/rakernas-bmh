"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertTriangle,
  ExternalLink,
  Loader2,
  Pencil,
  Plus,
  Save,
  Shirt,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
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
import { ContentFormDialog } from "@/components/admin/content-manager";
import { deleteContent, saveSiteContentSectionSettings } from "@/app/(admin)/kelola-konten/actions";
import { contentImageUrl, type DresscodeRow, type FieldErrors } from "@/lib/content/schema";

interface DresscodeManagerProps {
  rows: DresscodeRow[];
  initialNote: string;
  tenantName: string;
  publicHref: string;
  migrationMissing?: boolean;
}

export function DresscodeManager({
  rows,
  initialNote,
  tenantName,
  publicHref,
  migrationMissing = false,
}: DresscodeManagerProps) {
  const router = useRouter();
  const [editing, setEditing] = useState<DresscodeRow | "new" | null>(null);
  const [toDelete, setToDelete] = useState<DresscodeRow | null>(null);
  const [noteErrors, setNoteErrors] = useState<FieldErrors>({});
  const [isSavingNote, startNoteTransition] = useTransition();
  const [isDeleting, startDeleteTransition] = useTransition();

  const submitNote = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startNoteTransition(async () => {
      const res = await saveSiteContentSectionSettings("dresscode", fd);
      if (!res.success) {
        setNoteErrors(res.fieldErrors ?? {});
        toast.error(res.error);
        return;
      }
      setNoteErrors({});
      toast.success("Catatan Dress Code disimpan.");
      router.refresh();
    });
  };

  const confirmDelete = () => {
    if (!toDelete) return;
    startDeleteTransition(async () => {
      const res = await deleteContent("dresscode", toDelete.id);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(`${toDelete.day_label} dihapus.`);
      setToDelete(null);
      router.refresh();
    });
  };

  return (
    <section className="space-y-5">
      <header className="flex flex-col gap-3.5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="text-[11px] font-bold tracking-wider text-brand-green-text uppercase">
            Kelola Konten • {tenantName}
          </p>
          <h1 className="font-heading text-2xl font-bold text-primary sm:text-[28px]">Dress Code</h1>
          <p className="hidden text-sm text-ink-muted sm:block">
            Atur panduan busana peserta per hari beserta catatan/badge utama yang tampil di beranda.
          </p>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5">
          <Link
            href={publicHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-line bg-white px-3.5 text-xs font-semibold text-primary shadow-2xs transition-colors hover:bg-secondary sm:h-[42px] sm:px-4 sm:text-sm"
          >
            <span className="hidden sm:inline">Halaman Publik</span>
            <ExternalLink className="size-4 text-brand-green-text" aria-hidden="true" />
          </Link>
          <Button
            type="button"
            disabled={migrationMissing}
            className="h-10 flex-1 gap-2 rounded-xl px-4 text-sm font-semibold shadow-2xs sm:h-[42px] sm:flex-initial sm:px-5"
            onClick={() => setEditing("new")}
          >
            <Plus className="size-4" aria-hidden="true" />
            Tambah Dress Code
          </Button>
        </div>
      </header>

      {migrationMissing && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-brand-gold/40 bg-gold-50 p-4 text-sm text-brand-gold-text"
        >
          <AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-semibold">Migrasi database 0039 belum dijalankan.</p>
            <p className="text-xs leading-relaxed">
              Saat ini sistem menampilkan data bawaan (read-only). Jalankan file{" "}
              <code className="rounded bg-white/70 px-1.5 py-0.5 font-mono text-[11px]">
                supabase/migrations/0039_dresscode_fasilitas_jelajah.sql
              </code>{" "}
              di Supabase SQL Editor agar perubahan dapat disimpan ke database.
            </p>
          </div>
        </div>
      )}

      {/* Pengaturan Catatan / Badge Atas */}
      <form
        onSubmit={submitNote}
        className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4 shadow-2xs sm:flex-row sm:items-end sm:p-5"
        noValidate
      >
        <div className="flex-1 space-y-1.5">
          <Label htmlFor="dresscode-note" className="text-xs font-semibold text-ink">
            Catatan / Badge Atas Dress Code
          </Label>
          <Input
            id="dresscode-note"
            name="dresscodeNote"
            defaultValue={initialNote}
            placeholder="Contoh: Songkok Nasional di setiap sesi (kosongkan jika tidak perlu)"
            className="h-10 rounded-xl border-line"
            aria-invalid={Boolean(noteErrors.dresscodeNote) || undefined}
          />
          {noteErrors.dresscodeNote && (
            <p className="text-xs text-danger">{noteErrors.dresscodeNote}</p>
          )}
        </div>
        <Button
          type="submit"
          disabled={isSavingNote || migrationMissing}
          className="h-10 gap-2 rounded-xl px-5 font-semibold shadow-2xs sm:shrink-0"
        >
          {isSavingNote ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Save className="size-4" aria-hidden="true" />
          )}
          Simpan Catatan
        </Button>
      </form>

      {/* Grid Kartu Dress Code */}
      {rows.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-line bg-white px-6 py-12 text-center shadow-2xs">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-green-100/60 text-brand-green-text">
            <Shirt className="size-6" aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <p className="font-heading text-base font-bold text-primary">Belum ada item Dress Code</p>
            <p className="text-xs text-ink-muted">
              Tambahkan panduan busana untuk tiap hari kegiatan agar tampil di beranda {tenantName}.
            </p>
          </div>
          {!migrationMissing && (
            <Button type="button" className="mt-1 h-10 gap-2 rounded-xl" onClick={() => setEditing("new")}>
              <Plus className="size-4" aria-hidden="true" />
              Tambah Dress Code Pertama
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((row, idx) => (
            <article
              key={row.id}
              className="flex flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-2xs"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface">
                <Image
                  src={contentImageUrl(row.image_path)}
                  alt={`Dress code ${row.day_label}`}
                  fill
                  sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                  className="object-cover"
                />
                <span className="absolute inset-x-0 bottom-0 h-20 bg-linear-to-b from-transparent to-[#04362F]/80" />
                <div className="absolute inset-x-3.5 bottom-3 flex items-end justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold tracking-wider text-brand-gold uppercase">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <h2 className="font-heading text-base font-bold text-white">{row.day_label}</h2>
                  </div>
                  <span className="rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-semibold text-primary">
                    Urutan {row.urutan}
                  </span>
                </div>
              </div>

              <div className="flex flex-1 flex-col justify-between gap-4 p-4">
                <p className="text-sm leading-relaxed text-ink-muted">{row.description}</p>
                <div className="flex items-center justify-end gap-2 border-t border-line pt-3">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={migrationMissing}
                    className="h-9 flex-1 gap-1.5 rounded-xl border-line bg-white text-xs font-semibold text-primary hover:bg-surface"
                    onClick={() => setEditing(row)}
                  >
                    <Pencil className="size-3.5" aria-hidden="true" />
                    Edit
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={migrationMissing}
                    aria-label={`Hapus ${row.day_label}`}
                    className="h-9 w-9 shrink-0 rounded-xl border-danger/30 bg-white p-0 text-danger hover:bg-danger/10 hover:text-danger"
                    onClick={() => setToDelete(row)}
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {editing && (
        <ContentFormDialog
          key={editing === "new" ? "new-dresscode" : editing.id}
          kind="dresscode"
          row={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            router.refresh();
          }}
        />
      )}

      <Dialog open={Boolean(toDelete)} onOpenChange={(open) => !open && setToDelete(null)}>
        <DialogContent className="max-w-md rounded-3xl p-6">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-heading text-lg font-bold text-danger">
              <AlertTriangle className="size-5" aria-hidden="true" />
              Hapus Dress Code?
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed text-ink-muted">
              Item <strong className="text-ink">{toDelete?.day_label ?? ""}</strong> akan dihapus permanen dari
              beranda publik.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4 flex items-center justify-end gap-2">
            <Button type="button" variant="outline" className="h-11 rounded-xl" onClick={() => setToDelete(null)}>
              Batal
            </Button>
            <Button
              type="button"
              className="h-11 gap-2 rounded-xl bg-danger text-white hover:bg-danger/90"
              onClick={confirmDelete}
              disabled={isDeleting}
            >
              {isDeleting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Trash2 className="size-4" aria-hidden="true" />}
              Ya, hapus
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
