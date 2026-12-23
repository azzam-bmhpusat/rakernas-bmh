"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Download, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import type { FotoKontributor } from "@/lib/content/schema";
import { deleteContribution } from "@/app/(site)/publikasi/foto-galeri-kegiatan/actions";

const waktu = new Intl.DateTimeFormat("id-ID", {
  day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta",
});

/** URL publik Supabase + ?download= -> browser mengunduh file dengan nama tersebut. */
function downloadUrl(foto: FotoKontributor): string {
  const ext = foto.url.split("?")[0].split(".").pop() || "webp";
  return `${foto.url}?download=${encodeURIComponent(`foto-rapat-kerja-${foto.id}.${ext}`)}`;
}

/** Grid foto kontributor: klik untuk pratinjau besar + unduh; tombol hapus hanya untuk admin. */
export function KontribusiGaleri({ photos, isAdmin }: { photos: FotoKontributor[]; isAdmin: boolean }) {
  const router = useRouter();
  const [viewing, setViewing] = useState<FotoKontributor | null>(null);
  const [toDelete, setToDelete] = useState<FotoKontributor | null>(null);
  const [isPending, startTransition] = useTransition();

  const confirmDelete = () => {
    if (!toDelete) return;
    const target = toDelete;
    startTransition(async () => {
      const res = await deleteContribution(target.id);
      if (!res.success) return void toast.error(res.error);
      toast.success("Foto dihapus.");
      setToDelete(null);
      setViewing(null);
      router.refresh();
    });
  };

  return (
    <>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {photos.map((p) => (
          <li key={p.id} className="space-y-1.5">
            <button
              type="button"
              onClick={() => setViewing(p)}
              aria-label={`Lihat foto dari ${p.uploaderName}`}
              className="relative block aspect-square w-full overflow-hidden rounded-xl border border-line bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <Image src={p.url} alt="" fill sizes="(min-width: 1280px) 240px, (min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw" className="object-cover" />
            </button>
            <p className="truncate text-[11px] text-ink-muted">
              oleh <span className="font-medium text-ink">{p.uploaderName}</span> · {waktu.format(new Date(p.createdAt))}
            </p>
          </li>
        ))}
      </ul>

      <Dialog open={Boolean(viewing)} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent className="max-h-[92svh] overflow-y-auto rounded-2xl p-4 sm:max-w-3xl sm:p-6">
          <DialogHeader>
            <DialogTitle className="font-heading text-base font-bold text-primary">Foto kontributor</DialogTitle>
            <DialogDescription className="text-xs text-ink-muted">
              {viewing && <>oleh {viewing.uploaderName} · {waktu.format(new Date(viewing.createdAt))}</>}
            </DialogDescription>
          </DialogHeader>
          {viewing && (
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-black">
              <Image src={viewing.url} alt={`Foto dari ${viewing.uploaderName}`} fill sizes="(min-width: 768px) 720px, 100vw" className="object-contain" />
            </div>
          )}
          <DialogFooter className="mx-0 mb-0 rounded-none border-0 bg-transparent p-0 pt-2 *:w-full sm:*:w-auto">
            {isAdmin && viewing && (
              <Button type="button" variant="outline" className="h-11 gap-2 rounded-xl text-danger" onClick={() => setToDelete(viewing)}>
                <Trash2 className="size-4" aria-hidden />
                Hapus
              </Button>
            )}
            {viewing && (
              <a
                href={downloadUrl(viewing)}
                download
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-brand-green-night"
              >
                <Download className="size-4" aria-hidden />
                Unduh
              </a>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(toDelete)} onOpenChange={(o) => !o && !isPending && setToDelete(null)}>
        <DialogContent className="max-w-md rounded-2xl p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle className="font-heading text-lg font-bold text-danger">Hapus foto?</DialogTitle>
            <DialogDescription className="text-xs leading-relaxed text-ink-muted">
              Foto dari <strong className="text-ink">{toDelete?.uploaderName}</strong> akan dihapus permanen dari galeri kontributor.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mx-0 mb-0 rounded-none border-0 bg-transparent p-0 pt-2 *:w-full sm:*:w-auto">
            <Button type="button" variant="outline" className="h-11 rounded-xl" onClick={() => setToDelete(null)} disabled={isPending}>Batal</Button>
            <Button type="button" className="h-11 gap-2 rounded-xl bg-danger text-white hover:bg-danger/90" onClick={confirmDelete} disabled={isPending}>
              {isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Trash2 className="size-4" aria-hidden />}
              Ya, hapus
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
