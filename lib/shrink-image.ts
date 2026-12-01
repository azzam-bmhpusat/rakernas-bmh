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

/**
 * Perkecil foto di browser ke sisi terpanjang 1600px WebP agar di bawah batas body Server Action
 * dan selalu dalam format yang diterima server (JPEG/PNG/WebP).
 * Melempar Error(UNREADABLE_IMAGE) bila format tidak bisa dibaca.
 */
export async function shrinkImage(file: File, name = "foto"): Promise<File> {
  const bitmap = await decodeImage(file);
  const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas tidak tersedia");
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.82));
  if (!blob || blob.type !== "image/webp") throw new Error("WebP tidak didukung");
  // Asli boleh dipakai hanya bila formatnya sudah diterima server, sudah kecil, dan hasil WebP tidak lebih kecil.
  const serverReady = (CONTENT_IMAGE_MIME as readonly string[]).includes(file.type);
  if (serverReady && blob.size >= file.size && file.size <= CONTENT_IMAGE_MAX_BYTES) return file;
  return new File([blob], `${name}.webp`, { type: "image/webp" });
}
