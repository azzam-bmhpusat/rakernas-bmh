import { CONTENT_IMAGE_MAX_BYTES, CONTENT_IMAGE_MIME } from "@/lib/content/schema";

const MAX_IMAGE_SIDE = 1600;

export const UNREADABLE_IMAGE = "Format foto ini tidak bisa dibaca browser. Coba kirim sebagai JPG atau PNG.";

/** Untuk atribut accept: semua gambar + HEIC/HEIF yang sering disembunyikan file picker Windows/Android. */
export const IMAGE_ACCEPT = "image/*,.heic,.heif";

const HEIC_MIME = /^image\/hei[cf](-sequence)?$/i;
const HEIC_EXT = /\.(heic|heif)$/i;

/** HEIC dari iPhone: Safari bisa membacanya sendiri, browser lain butuh libheif (dimuat hanya bila perlu). */
async function decodeHeic(file: File): Promise<ImageBitmap> {
  const { heicTo } = await import("heic-to");
  return heicTo({ blob: file, type: "bitmap" });
}

async function looksLikeHeic(file: File): Promise<boolean> {
  if (HEIC_MIME.test(file.type) || HEIC_EXT.test(file.name)) return true;
  const { isHeic } = await import("heic-to");
  return isHeic(file).catch(() => false);
}

/**
 * Baca file gambar format apa pun yang bisa dibaca browser (JPEG, PNG, WebP, GIF, BMP, AVIF, ...),
 * plus HEIC/HEIF lewat heic-to. Melempar UNREADABLE_IMAGE bila tidak bisa dibaca (mis. RAW).
 */
export async function decodeImage(file: File): Promise<ImageBitmap> {
  const labeledHeic = HEIC_MIME.test(file.type) || HEIC_EXT.test(file.name);
  if (!labeledHeic) {
    try {
      return await createImageBitmap(file);
    } catch {
      // Lanjut: HEIC tanpa label (MIME kosong / octet-stream) atau memang tidak bisa dibaca.
    }
  }
  try {
    // Safari membaca HEIC langsung; coba dulu sebelum memuat libheif.
    if (labeledHeic) {
      try {
        return await createImageBitmap(file);
      } catch {
        /* pakai libheif */
      }
    }
    if (await looksLikeHeic(file)) return await decodeHeic(file);
  } catch {
    /* jatuh ke pesan umum */
  }
  throw new Error(UNREADABLE_IMAGE);
}

export interface ShrinkImageOptions {
  /** Sisi terpanjang maksimal dalam piksel (default 1600). */
  maxSide?: number;
  /** Kualitas awal WebP 0..1 (default 0.82). */
  quality?: number;
  /** Jika terisi dan hasil lebih besar, kualitas diturunkan bertahap agar tetap ringan. */
  targetMaxBytes?: number;
  /** Batas maksimum ukuran file asli agar lolos langsung bila WebP lebih besar (default CONTENT_IMAGE_MAX_BYTES). */
  maxBytes?: number;
}

/**
 * Perkecil foto di browser ke format WebP ringan agar cepat di-load dan lolos batas Server Action.
 * Melempar Error(UNREADABLE_IMAGE) bila format tidak bisa dibaca.
 */
export async function shrinkImage(
  file: File,
  name = "foto",
  options?: ShrinkImageOptions,
): Promise<File> {
  const maxSide = options?.maxSide ?? MAX_IMAGE_SIDE;
  const initialQuality = options?.quality ?? 0.82;
  const maxLimit = options?.maxBytes ?? CONTENT_IMAGE_MAX_BYTES;

  const bitmap = await decodeImage(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas tidak tersedia");
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const encode = (q: number) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", q));

  let blob = await encode(initialQuality);
  if (!blob || blob.type !== "image/webp") throw new Error("WebP tidak didukung");

  if (options?.targetMaxBytes && blob.size > options.targetMaxBytes) {
    for (const nextQuality of [Math.max(0.6, initialQuality - 0.12), 0.56]) {
      if (nextQuality >= initialQuality) continue;
      const candidate = await encode(nextQuality);
      if (candidate && candidate.type === "image/webp" && candidate.size < blob.size) {
        blob = candidate;
      }
      if (blob.size <= options.targetMaxBytes) break;
    }
  }

  // Asli boleh dipakai hanya bila formatnya sudah diterima server, sudah kecil, dan hasil WebP tidak lebih kecil.
  const serverReady = (CONTENT_IMAGE_MIME as readonly string[]).includes(file.type);
  if (serverReady && blob.size >= file.size && file.size <= maxLimit) return file;
  return new File([blob], `${name}.webp`, { type: "image/webp" });
}
