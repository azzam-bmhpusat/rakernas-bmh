import { safeNextPath } from "@/lib/profile-contact";
import {
  isReservedTenantSlug,
  PUSAT_SLUG,
  tenantDisplayPath,
  tenantFormPath,
  tenantHomePath,
} from "@/lib/tenant";

export type PublicRouteKind = "home" | "form" | "display" | "display-absen" | "pusat-only";

export interface PublicRouteTenant {
  kind: PublicRouteKind;
  targetSlug: string;
}

export interface TenantAuthScope {
  user: unknown;
  isSuperAdmin: boolean;
  tenantSlug: string | null;
  tenantActive?: boolean;
  allowedTenantSlugs?: string[];
}

const PUSAT_ONLY_PATHS = new Set([
  "/form-data-direksi",
  "/peraturan-acara",
  "/testing-jam-ramai",
]);

function normalizePathname(pathname: string): string {
  if (!pathname || pathname === "/") return "/";
  const trimmed = pathname.replace(/\/+$/, "");
  return trimmed || "/";
}

function normalizeSlug(raw: string | null | undefined): string | null {
  const clean = raw?.trim().toLowerCase();
  return clean ? clean : null;
}

function buildDisplayRedirect(
  ownSlug: string,
  kind: "display" | "display-absen",
  searchParams?: URLSearchParams
): string {
  const rawSesi = searchParams?.get("sesi")?.trim();
  const parsedSesi = rawSesi && /^\d+$/.test(rawSesi) ? Number(rawSesi) : undefined;
  return tenantDisplayPath(ownSlug, kind, parsedSesi);
}

/**
 * Memetakan rute publik ke jenis halaman dan slug tenant tujuannya.
 * Mengembalikan `null` untuk rute bersama (login, profile, member, admin, absen, api).
 */
export function extractPublicRouteTenant(
  pathname: string,
  searchParams?: URLSearchParams
): PublicRouteTenant | null {
  const clean = normalizePathname(pathname);
  if (clean === "/") {
    return { kind: "home", targetSlug: PUSAT_SLUG };
  }
  if (clean === "/form") {
    return { kind: "form", targetSlug: PUSAT_SLUG };
  }
  if (PUSAT_ONLY_PATHS.has(clean)) {
    return { kind: "pusat-only", targetSlug: PUSAT_SLUG };
  }
  if (clean === "/display") {
    const daerah = normalizeSlug(searchParams?.get("daerah")) ?? PUSAT_SLUG;
    return { kind: "display", targetSlug: daerah };
  }
  if (clean === "/display-absen") {
    const daerah = normalizeSlug(searchParams?.get("daerah")) ?? PUSAT_SLUG;
    return { kind: "display-absen", targetSlug: daerah };
  }

  const parts = clean.split("/").filter(Boolean);
  if (parts.length === 1) {
    const slug = parts[0].toLowerCase();
    if (slug === PUSAT_SLUG || !isReservedTenantSlug(slug)) {
      return { kind: "home", targetSlug: slug };
    }
    return null;
  }

  if (parts.length === 2) {
    const slug = parts[0].toLowerCase();
    const sub = parts[1].toLowerCase();
    if (slug === PUSAT_SLUG || !isReservedTenantSlug(slug)) {
      if (sub === "form") return { kind: "form", targetSlug: slug };
      if (sub === "display") return { kind: "display", targetSlug: slug };
      if (sub === "display-absen") return { kind: "display-absen", targetSlug: slug };
    }
  }

  return null;
}

/**
 * Menentukan URL redirect bila user yang login (non-Super Admin) mencoba mengakses
 * halaman publik milik tenant yang bukan bagian dari keanggotaannya (atau display-absen tanpa Pusat).
 * Mengembalikan `null` jika akses diizinkan.
 */
export function resolveTenantPublicRedirect(
  pathname: string,
  searchParams: URLSearchParams | undefined,
  auth: TenantAuthScope
): string | null {
  if (!auth.user || auth.isSuperAdmin) return null;
  const ownSlug = normalizeSlug(auth.tenantSlug);
  const allowedList = (
    auth.allowedTenantSlugs && auth.allowedTenantSlugs.length > 0
      ? auth.allowedTenantSlugs
      : ownSlug
        ? [ownSlug]
        : []
  )
    .map((s) => normalizeSlug(s))
    .filter((s): s is string => s !== null);
  const allowed = new Set(allowedList);
  if (allowed.size === 0) return null;

  const fallbackSlug = ownSlug && allowed.has(ownSlug) ? ownSlug : allowedList[0];
  const hasPusat = allowed.has(PUSAT_SLUG);

  const route = extractPublicRouteTenant(pathname, searchParams);
  if (!route) return null;

  if (route.kind === "display-absen") {
    if (route.targetSlug === PUSAT_SLUG && hasPusat) {
      return null;
    }
    return hasPusat
      ? buildDisplayRedirect(PUSAT_SLUG, "display-absen", searchParams)
      : buildDisplayRedirect(fallbackSlug, "display", searchParams);
  }

  if (allowed.has(route.targetSlug)) {
    return null;
  }

  if (route.kind === "form") {
    return tenantFormPath(fallbackSlug);
  }
  if (route.kind === "display") {
    return buildDisplayRedirect(fallbackSlug, "display", searchParams);
  }
  return tenantHomePath(fallbackSlug);
}

/**
 * Memastikan parameter `?next=` pasca-login tetap aman dan tidak mengarahkan user
 * ke halaman publik milik tenant lain.
 */
export function sanitizeTenantNextPath(
  nextPath: string | null | undefined,
  auth: TenantAuthScope,
  fallback = "/profile"
): string {
  const safe = safeNextPath(nextPath, fallback);
  try {
    const parsed = new URL(safe, "http://localhost");
    const redirected = resolveTenantPublicRedirect(parsed.pathname, parsed.searchParams, auth);
    if (!redirected) return safe;
    const route = extractPublicRouteTenant(parsed.pathname, parsed.searchParams);
    if (route?.kind === "home" && parsed.hash) {
      return `${redirected}${parsed.hash}`;
    }
    return redirected;
  } catch {
    return fallback;
  }
}
