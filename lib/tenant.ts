import { z } from "zod";

export const PUSAT_SLUG = "pusat";
export const ADMIN_TENANT_COOKIE = "admin_active_tenant";
export const MEMBER_TENANT_COOKIE = "member_active_tenant";
export const ALL_TENANTS_SCOPE = "all";

export const RESERVED_TENANT_SLUGS = new Set([
  "pusat",
  "all",
  "admin",
  "dashboard",
  "login",
  "logout",
  "auth",
  "api",
  "absen",
  "display",
  "display-absen",
  "profile",
  "publikasi",
  "informasi-kamar-hotel",
  "kedatangan-peserta",
  "khusus-peserta",
  "peraturan-acara",
  "kebijakan-privasi",
  "form",
  "form-data-direksi",
  "testing-jam-ramai",
  "rekap-kehadiran",
  "scan-absen",
  "kelola-sesi-acara",
  "kelola-konten",
  "kelola-daerah",
  "monitoring-daerah",
  "manajemen-user",
  "pengaturan",
  "_next",
  "icons",
  "rakernas",
  "galeri-fasilitas-hotel",
  "assets",
  "robots.txt",
  "sitemap.xml",
  "manifest.webmanifest",
  "sw.js",
  "offline.html",
  "favicon.ico",
]);

export interface TenantInfo {
  id: string;
  slug: string;
  nama: string;
  kota: string | null;
  isPusat: boolean;
  isActive: boolean;
  /** Waktu daerah pertama kali diinput (ISO); dipakai untuk urutan tampil. */
  createdAt?: string;
}

export function isReservedTenantSlug(slug: string): boolean {
  return RESERVED_TENANT_SLUGS.has(slug.trim().toLowerCase());
}

/** Normalize user input into a valid URL slug candidate. */
export function normalizeTenantSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "");
}

export const tenantSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, "Slug daerah minimal 2 karakter.")
  .max(64, "Slug daerah maksimal 64 karakter.")
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug hanya boleh huruf kecil, angka, dan tanda hubung (-).")
  .refine((slug) => !isReservedTenantSlug(slug), {
    message: "Slug tersebut dicadangkan oleh sistem. Gunakan nama lain.",
  });

export const createTenantSchema = z.object({
  nama: z
    .string()
    .trim()
    .min(2, "Nama daerah minimal 2 karakter.")
    .max(120, "Nama daerah maksimal 120 karakter."),
  slug: tenantSlugSchema,
  kota: z
    .string()
    .trim()
    .max(100, "Nama kota maksimal 100 karakter.")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const updateTenantSchema = z.object({
  nama: z
    .string()
    .trim()
    .min(2, "Nama daerah minimal 2 karakter.")
    .max(120, "Nama daerah maksimal 120 karakter."),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, "Slug daerah minimal 2 karakter.")
    .max(64, "Slug daerah maksimal 64 karakter.")
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug hanya boleh huruf kecil, angka, dan tanda hubung (-)."),
  kota: z
    .string()
    .trim()
    .max(100, "Nama kota maksimal 100 karakter.")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export type CreateTenantInput = z.input<typeof createTenantSchema>;
export type UpdateTenantInput = z.input<typeof updateTenantSchema>;

/** Homepage URL for a tenant: '/' for Pusat, '/<slug>' for regions. */
export function tenantHomePath(slug: string | null | undefined): string {
  if (!slug || slug === PUSAT_SLUG) return "/";
  return `/${slug}`;
}

/** Display URL for a tenant: '/display' for Pusat, '/<slug>/display' for regions. */
export function tenantDisplayPath(
  slug: string | null | undefined,
  kind: "display" | "display-absen" = "display",
  sessionId?: number
): string {
  const base = !slug || slug === PUSAT_SLUG ? `/${kind}` : `/${slug}/${kind}`;
  return sessionId !== undefined ? `${base}?sesi=${sessionId}` : base;
}

/** Participant form URL for a tenant: '/form' for Pusat, '/<slug>/form' for regions. */
export function tenantFormPath(slug: string | null | undefined): string {
  if (!slug || slug === PUSAT_SLUG) return "/form";
  return `/${slug}/form`;
}
