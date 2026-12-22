"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { RotateCcw, Upload, X } from "lucide-react";
import { cn } from "cn";
import { EVENT_INFO, FOOTER_DATA } from "@/content/rakernas";
import { CONTENT_IMAGE_MIME, CONTENT_MEDIA_MAX_BYTES, contentImageError } from "@/lib/content/schema";
import type { EventImage } from "@/lib/event-images";
import { WhatsAppPhoto } from "@/components/rakernas/whatsapp-float";
import { Button } from "@/components/ui/button";

// undefined = belum diubah, null = kembalikan ke bawaan saat disimpan.
export type ImageDraft = { file: File; preview: string } | null | undefined;

function LogoPreview({ src }: { src?: string }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:gap-3">
      {[
        { label: "Navbar", fallback: EVENT_INFO.logoSrc, background: "bg-white" },
        { label: "Footer", fallback: FOOTER_DATA.logoSrc, background: "bg-brand-green-night" },
      ].map(({ label, fallback, background }) => (
        <figure key={label}>
          <div className={cn("flex h-20 items-center justify-center rounded-xl border px-2", background)}>
            <span className="relative block h-10 w-full max-w-32">
              <Image src={src ?? fallback} alt={`Pratinjau logo di ${label}`} fill sizes="128px"
                unoptimized={src?.startsWith("blob:")}
                className={!src && label === "Footer" ? "object-cover object-[50%_51%]" : "object-contain"} />
            </span>
          </div>
          <figcaption className="mt-1.5 text-center text-xs text-muted-foreground">{label}</figcaption>
        </figure>
      ))}
    </div>
  );
}

export function EventImageField({ kind, savedUrl, draft, onChange }: {
  kind: EventImage;
  savedUrl?: string;
  draft: ImageDraft;
  onChange: (draft: ImageDraft) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string>();
  const preview = draft?.preview;
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  const src = draft === undefined ? savedUrl : preview;
  const logo = kind === "logo";
  const label = logo ? "logo" : "foto";

  return (
    <div className={cn("min-w-0", logo ? "space-y-4" : "flex items-start gap-4 sm:items-center sm:gap-5")}>
      {logo ? <LogoPreview src={src} /> : (
        <span className="relative mt-1 ml-1 block size-14 shrink-0 rounded-full shadow-md sm:mt-0 sm:size-16" role="img" aria-label="Pratinjau foto popup WhatsApp">
          <WhatsAppPhoto src={src} />
        </span>
      )}
      <div className="min-w-0 space-y-2">
        {!logo && <p className="text-sm font-medium">Foto popup WhatsApp</p>}
        <input
          ref={input}
          type="file"
          hidden
          aria-label={logo ? "File logo acara" : "File foto popup WhatsApp"}
          accept={CONTENT_IMAGE_MIME.join(",")}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (!file) return;
            const problem = contentImageError(file, CONTENT_MEDIA_MAX_BYTES);
            if (problem) return setError(problem);
            setError(undefined);
            onChange({ file, preview: URL.createObjectURL(file) });
          }}
        />
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" type="button" onClick={() => input.current?.click()}>
            <Upload />{src ? "Ganti" : "Unggah"} {label}
          </Button>
          {draft !== undefined ? (
            <Button type="button" variant="ghost" onClick={() => { setError(undefined); onChange(undefined); }}>
              <X />Batalkan
            </Button>
          ) : savedUrl && (
            <Button type="button" variant="ghost" onClick={() => { setError(undefined); onChange(null); }}>
              <RotateCcw />Kembali ke bawaan
            </Button>
          )}
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">
          JPG, PNG, atau WebP hingga 1 MB. {logo ? "Pilih logo yang jelas di latar terang dan gelap." : "Gunakan foto persegi dengan wajah di tengah."}
        </p>
        {draft !== undefined && (
          <p role="status" className="text-sm font-medium text-primary">
            {draft ? "Gambar baru belum disimpan." : "Gambar bawaan akan digunakan setelah disimpan."}
          </p>
        )}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </div>
    </div>
  );
}
