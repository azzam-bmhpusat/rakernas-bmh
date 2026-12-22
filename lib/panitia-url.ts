import { PUSAT_SLUG } from "@/lib/tenant";
import { extractPublicRouteTenant } from "@/lib/tenant-access";

type Panitia = { href: string; logoUrl?: string; whatsappPhotoUrl?: string };
export type PanitiaUrlMap = Record<string, Panitia>;

/** Rute eksplisit menentukan tenant. Hanya halaman bersama yang mengikuti akun. */
export function pickPanitia(
  map: PanitiaUrlMap,
  pathname: string | null | undefined,
  fallbackSlug?: string | null
): Panitia {
  const slug = extractPublicRouteTenant(pathname ?? "/")?.targetSlug ?? fallbackSlug ?? PUSAT_SLUG;
  // Jangan mewariskan foto atau logo Pusat jika data daerah tidak tersedia.
  return Object.hasOwn(map, slug) ? map[slug] : { href: map[PUSAT_SLUG]?.href ?? "" };
}
