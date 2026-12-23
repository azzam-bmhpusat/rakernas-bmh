"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ImageIcon, Loader2, RotateCcw, Save, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CONTENT_IMAGE_MIME, CONTENT_MEDIA_MAX_BYTES, contentImageError } from "@/lib/content/schema";
import {
  DEFAULT_HOTEL_HERO_PRIMARY,
  DEFAULT_HOTEL_HERO_SECONDARY,
  type HotelHeroImages,
  type HotelHeroSlot,
} from "@/lib/hotel-hero-images";
import { saveHotelHeroImages } from "@/app/(admin)/kelola-konten/actions";

type ImageDraft = { file: File; preview: string } | null | undefined;

const SLOT_META: Record<
  HotelHeroSlot,
  { title: string; ratio: string; description: string; inputLabel: string; fallback: string }
> = {
  primary: {
    title: "Gambar Hero Utama (4:3)",
    ratio: "aspect-[4/3]",
    description: "Foto besar di sisi kanan header halaman Informasi Kamar Hotel.",
    inputLabel: "File gambar hero utama kamar hotel",
    fallback: DEFAULT_HOTEL_HERO_PRIMARY,
  },
  secondary: {
    title: "Gambar Hero Sekunder / Inset (8:7)",
    ratio: "aspect-[8/7]",
    description: "Foto kecil di sudut kanan bawah yang menumpuk di depan gambar utama.",
    inputLabel: "File gambar hero sekunder kamar hotel",
    fallback: DEFAULT_HOTEL_HERO_SECONDARY,
  },
};

function SlotControl({
  slot,
  savedUrl,
  draft,
  error,
  disabled,
  onSelect,
  onReset,
  onCancel,
  onError,
}: {
  slot: HotelHeroSlot;
  savedUrl?: string;
  draft: ImageDraft;
  error?: string;
  disabled: boolean;
  onSelect: (file: File) => void;
  onReset: () => void;
  onCancel: () => void;
  onError: (msg?: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const meta = SLOT_META[slot];
  const src = draft === undefined ? (savedUrl ?? meta.fallback) : (draft?.preview ?? meta.fallback);
  const hasCustomSaved = Boolean(savedUrl);

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface/50 p-4">
      <div className="flex items-start gap-3">
        <div
          className={`relative w-24 shrink-0 overflow-hidden rounded-xl border border-line bg-white ${meta.ratio}`}
        >
          <Image
            src={src}
            alt={`Pratinjau ${meta.title}`}
            fill
            sizes="96px"
            unoptimized={src.startsWith("blob:")}
            className="object-cover"
          />
        </div>
        <div className="min-w-0 space-y-1">
          <p className="text-sm font-semibold text-primary">{meta.title}</p>
          <p className="text-xs leading-relaxed text-ink-muted">{meta.description}</p>
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        hidden
        aria-label={meta.inputLabel}
        accept={CONTENT_IMAGE_MIME.join(",")}
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (!file) return;
          const problem = contentImageError(file, CONTENT_MEDIA_MAX_BYTES);
          if (problem) return onError(problem);
          onError(undefined);
          onSelect(file);
        }}
      />

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled}
          className="h-9 gap-1.5 rounded-lg border-line bg-white px-3 text-xs font-semibold text-ink hover:bg-surface"
          onClick={() => inputRef.current?.click()}
        >
          <Upload className="size-3.5" aria-hidden="true" />
          {hasCustomSaved || draft ? "Ganti gambar" : "Unggah gambar"}
        </Button>

        {draft !== undefined ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={disabled}
            className="h-9 gap-1.5 rounded-lg px-3 text-xs"
            onClick={() => {
              onError(undefined);
              onCancel();
            }}
          >
            <X className="size-3.5" aria-hidden="true" />
            Batalkan
          </Button>
        ) : (
          hasCustomSaved && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={disabled}
              className="h-9 gap-1.5 rounded-lg px-3 text-xs"
              onClick={() => {
                onError(undefined);
                onReset();
              }}
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              Kembali ke bawaan
            </Button>
          )
        )}
      </div>

      <p className="text-[11px] text-ink-muted">JPG, PNG, atau WebP hingga 1 MB.</p>
      {draft !== undefined && (
        <p role="status" className="text-xs font-medium text-primary">
          {draft ? "Gambar baru belum disimpan." : "Gambar bawaan akan digunakan setelah disimpan."}
        </p>
      )}
      {error && (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/** Pengaturan unggah 2 gambar hero halaman /informasi-kamar-hotel untuk semua tenant. */
export function HotelHeroImagesForm({
  tenantId,
  tenantName,
  initial,
}: {
  tenantId: string;
  tenantName: string;
  initial: HotelHeroImages;
}) {
  const router = useRouter();
  const [saved, setSaved] = useState<HotelHeroImages>(initial);
  const [primary, setPrimary] = useState<ImageDraft>();
  const [secondary, setSecondary] = useState<ImageDraft>();
  const [errors, setErrors] = useState<Partial<Record<HotelHeroSlot, string>>>({});
  const [isPending, startTransition] = useTransition();

  const primaryPreview = primary?.preview;
  const secondaryPreview = secondary?.preview;
  useEffect(
    () => () => {
      if (primaryPreview) URL.revokeObjectURL(primaryPreview);
    },
    [primaryPreview],
  );
  useEffect(
    () => () => {
      if (secondaryPreview) URL.revokeObjectURL(secondaryPreview);
    },
    [secondaryPreview],
  );

  const previewPrimary =
    primary === undefined
      ? (saved.primaryUrl ?? DEFAULT_HOTEL_HERO_PRIMARY)
      : (primary?.preview ?? DEFAULT_HOTEL_HERO_PRIMARY);
  const previewSecondary =
    secondary === undefined
      ? (saved.secondaryUrl ?? DEFAULT_HOTEL_HERO_SECONDARY)
      : (secondary?.preview ?? DEFAULT_HOTEL_HERO_SECONDARY);

  const hasChanges = primary !== undefined || secondary !== undefined;

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!hasChanges || isPending) return;
    const fd = new FormData();
    fd.set("tenantId", tenantId);
    if (primary !== undefined) fd.set("primary", primary?.file ?? "reset");
    if (secondary !== undefined) fd.set("secondary", secondary?.file ?? "reset");

    startTransition(async () => {
      try {
        const res = await saveHotelHeroImages(fd);
        if (!res.success) {
          toast.error(res.error);
          return;
        }
        setSaved(res.heroImages);
        setPrimary(undefined);
        setSecondary(undefined);
        setErrors({});
        toast.success("Gambar hero halaman kamar berhasil disimpan.");
        router.refresh();
      } catch {
        toast.error("Gagal menyimpan gambar hero. Periksa koneksi lalu coba lagi.");
      }
    });
  };

  return (
    <section className="rounded-2xl border border-line bg-white p-5 shadow-2xs">
      <form onSubmit={submit} className="space-y-5" noValidate>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-green-100/60 text-brand-green-text">
              <ImageIcon className="size-5" aria-hidden="true" />
            </span>
            <div className="space-y-0.5">
              <h2 className="font-heading text-base font-bold text-primary">
                Gambar Hero Halaman Kamar
              </h2>
              <p className="text-xs text-ink-muted">
                Atur 2 foto yang tampil di bagian atas halaman Informasi Kamar Hotel untuk{" "}
                {tenantName}.
              </p>
            </div>
          </div>

          <Button
            type="submit"
            disabled={!hasChanges || isPending}
            className="h-10 shrink-0 gap-2 rounded-xl px-4 text-sm font-semibold shadow-2xs"
          >
            {isPending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="size-4" aria-hidden="true" />
            )}
            {isPending ? "Menyimpan..." : "Simpan Gambar Hero"}
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[260px_minmax(0,1fr)] lg:items-center">
          <div className="relative mx-auto w-full max-w-[260px] pr-5 pb-7">
            <div className="relative aspect-[4/3] overflow-hidden rounded-2xl shadow-md ring-2 ring-white">
              <Image
                src={previewPrimary}
                alt="Pratinjau komposisi gambar hero utama kamar hotel"
                fill
                sizes="240px"
                unoptimized={previewPrimary.startsWith("blob:")}
                className="object-cover"
              />
            </div>
            <div className="absolute right-0 bottom-0 aspect-[8/7] w-20 overflow-hidden rounded-xl shadow-md ring-2 ring-white">
              <Image
                src={previewSecondary}
                alt="Pratinjau komposisi gambar hero sekunder kamar hotel"
                fill
                sizes="80px"
                unoptimized={previewSecondary.startsWith("blob:")}
                className="object-cover"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <SlotControl
              slot="primary"
              savedUrl={saved.primaryUrl}
              draft={primary}
              error={errors.primary}
              disabled={isPending}
              onSelect={(file) => setPrimary({ file, preview: URL.createObjectURL(file) })}
              onReset={() => setPrimary(null)}
              onCancel={() => setPrimary(undefined)}
              onError={(msg) => setErrors((prev) => ({ ...prev, primary: msg }))}
            />
            <SlotControl
              slot="secondary"
              savedUrl={saved.secondaryUrl}
              draft={secondary}
              error={errors.secondary}
              disabled={isPending}
              onSelect={(file) => setSecondary({ file, preview: URL.createObjectURL(file) })}
              onReset={() => setSecondary(null)}
              onCancel={() => setSecondary(undefined)}
              onError={(msg) => setErrors((prev) => ({ ...prev, secondary: msg }))}
            />
          </div>
        </div>
      </form>
    </section>
  );
}
