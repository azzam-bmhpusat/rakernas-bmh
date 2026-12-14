import { PUSAT_SLUG } from "@/lib/tenant";

/** Peta slug daerah -> tautan WhatsApp panitia (footer_url event settings daerah itu). */
export type PanitiaUrlMap = Record<string, string>;

/** Tautan panitia untuk halaman saat ini: segmen pertama path = slug daerah; selain itu BMH Pusat. */
export function pickPanitiaUrl(map: PanitiaUrlMap, pathname: string | null | undefined): string {
  const slug = (pathname ?? "/").split("/")[1]?.toLowerCase() ?? "";
  return map[slug] ?? map[PUSAT_SLUG] ?? "";
}
