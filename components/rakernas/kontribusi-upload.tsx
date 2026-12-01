"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Camera, ImagePlus, Loader2 } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { CONTENT_IMAGE_MAX_BYTES } from "@/lib/content/schema";
import { shrinkImage } from "@/lib/shrink-image";
import { uploadContribution } from "@/app/(site)/publikasi/foto-galeri-kegiatan/actions";

const MAX_FILES = 10;

/** Kirim foto kontributor dari kamera atau galeri HP; satu foto per request (batas body Server Action). */
export function KontribusiUpload({ className }: { className?: string }) {
  const router = useRouter();
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);

  const send = async (list: FileList | null) => {
    const files = [...(list ?? [])];
    if (files.length === 0 || progress) return;
    if (files.length > MAX_FILES) toast.info(`Maksimal ${MAX_FILES} foto sekali kirim. ${MAX_FILES} foto pertama yang dikirim.`);
    const batch = files.slice(0, MAX_FILES);
    let ok = 0;
    setProgress({ done: 0, total: batch.length });
    for (const [i, file] of batch.entries()) {
      let toSend = file;
      try {
        toSend = await shrinkImage(file);
      } catch {
        if (file.size > CONTENT_IMAGE_MAX_BYTES || !/^image\/(jpeg|png|webp)$/.test(file.type)) {
          toast.error(`${file.name}: format atau ukuran foto tidak didukung.`);
          setProgress({ done: i + 1, total: batch.length });
          continue;
        }
      }
      const fd = new FormData();
      fd.set("foto", toSend);
      const res = await uploadContribution(fd);
      if (res.success) ok++;
      else toast.error(`${file.name}: ${res.error}`);
      setProgress({ done: i + 1, total: batch.length });
    }
    setProgress(null);
    if (cameraRef.current) cameraRef.current.value = "";
    if (galleryRef.current) galleryRef.current.value = "";
    if (ok > 0) {
      toast.success(`${ok} foto terkirim.`);
      router.refresh();
    }
  };

  const busy = progress !== null;
  return (
    <div className={cn("flex flex-col gap-2 sm:flex-row", className)}>
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => send(e.target.files)} />
      <input ref={galleryRef} type="file" accept="image/*" multiple hidden onChange={(e) => send(e.target.files)} />
      <Button
        type="button"
        disabled={busy}
        onClick={() => cameraRef.current?.click()}
        className="h-11 gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-brand-green-night"
      >
        <Camera className="size-4" aria-hidden />
        Ambil foto
      </Button>
      <Button
        type="button"
        variant="outline"
        disabled={busy}
        onClick={() => galleryRef.current?.click()}
        className="h-11 gap-2 rounded-xl border-line bg-white px-4 text-sm font-semibold text-primary hover:bg-secondary"
      >
        {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <ImagePlus className="size-4" aria-hidden />}
        {busy ? `Mengunggah ${Math.min(progress.done + 1, progress.total)} dari ${progress.total}` : "Pilih dari galeri"}
      </Button>
    </div>
  );
}
