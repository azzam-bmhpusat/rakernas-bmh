/** Kunci menu navbar; satu-satunya penentu item aktif dan posisi indikator. */
export type NavKey =
  | "beranda"
  | "rundown"
  | "dresscode"
  | "kamar-hotel"
  | "peraturan-acara"
  | "publikasi"
  | "profile";

/** Batas scrollY (px) yang masih dianggap "paling atas" beranda. */
export const TOP_THRESHOLD_PX = 48;

/** Href menu ("/", "/<daerah>", "#rundown", "/publikasi/...") atau hash URL ("#top") → kunci menu. */
export function keyForHref(href: string, homePath = "/"): NavKey | null {
  if (!href) return null;
  if (href === "/" || href === homePath || href === "#top" || href.endsWith("#top")) return "beranda";
  if (href === "#rundown" || href === "/#rundown" || href.endsWith("#rundown")) return "rundown";
  if (href === "#dresscode" || href.endsWith("#dresscode")) return "dresscode";
  if (href.startsWith("/informasi-kamar-hotel")) return "kamar-hotel";
  if (href.startsWith("/peraturan-acara")) return "peraturan-acara";
  if (href.startsWith("/publikasi")) return "publikasi";
  if (href.startsWith("/profile")) return "profile";
  return null;
}

/**
 * Path yang menentukan menu aktif: di /login dipakai halaman tujuan (?next=) agar menu
 * halaman yang meminta login tetap aktif; selain itu pathname apa adanya.
 */
export function navPathFor(pathname: string, loginNext: string | null): string {
  return pathname === "/login" && loginNext ? loginNext : pathname;
}

/**
 * Kunci hasil scroll-spy beranda: section yang melintasi garis baca; bila tidak ada,
 * Beranda hanya di dekat paling atas, selain itu pertahankan kunci sebelumnya (tanpa kedip).
 */
export function resolveSpyKey({
  sectionKey,
  scrollY,
  previous,
}: {
  sectionKey: NavKey | null;
  scrollY: number;
  previous: NavKey;
}): NavKey {
  if (sectionKey) return sectionKey;
  return scrollY < TOP_THRESHOLD_PX ? "beranda" : previous;
}
