import { CONTENT_IMAGE_MAX_BYTES } from "@/lib/content/schema";

const MAX_IMAGE_SIDE = 1600;

/**
 * Perkecil foto di browser ke sisi terpanjang 1600px WebP agar di bawah batas body Server Action.
 * Foto HP sering 3–8 MB (termasuk HEIC di Safari). Melempar error bila browser tidak bisa memproses.
 */
export async function shrinkImage(file: File, name = "foto"): Promise<File> {
  const bitmap = await createImageBitmap(file);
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
  // File kecil yang sudah pas tidak perlu diganti hasil yang lebih besar.
  if (blob.size >= file.size && file.size <= CONTENT_IMAGE_MAX_BYTES) return file;
  return new File([blob], `${name}.webp`, { type: "image/webp" });
}
