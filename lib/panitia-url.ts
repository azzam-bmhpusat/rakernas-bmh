import { PUSAT_SLUG } from "@/lib/tenant";

/** Peta slug daerah -> tautan WhatsApp panitia (footer_url event settings daerah itu). */
export type PanitiaUrlMap = Record<string, string>;

/** Tautan panitia untuk halaman saat ini: segmen pertama path = slug daerah; jika tidak ada, gunakan tenant user yang login, lalu BMH Pusat. */
export function pickPanitiaUrl(
  map: PanitiaUrlMap,
  pathname: string | null | undefined,
  fallbackSlug?: string | null
): string {
  const slug = (pathname ?? "/").split("/")[1]?.toLowerCase() ?? "";
  if (slug && map[slug]) return map[slug];
  if (fallbackSlug && map[fallbackSlug]) return map[fallbackSlug];
  return map[PUSAT_SLUG] ?? "";
}
