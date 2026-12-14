import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { PUSAT_SLUG, type TenantInfo } from "@/lib/tenant";

interface TenantDbRow {
  id: string;
  slug: string;
  nama: string;
  kota: string | null;
  is_pusat: boolean;
  is_active: boolean;
  created_at?: string | null;
}

const TENANT_COLUMNS = "id, slug, nama, kota, is_pusat, is_active, created_at";

export function toTenantInfo(row: TenantDbRow): TenantInfo {
  return {
    id: row.id,
    slug: row.slug,
    nama: row.nama,
    kota: row.kota,
    isPusat: row.is_pusat,
    isActive: row.is_active,
    ...(row.created_at ? { createdAt: row.created_at } : {}),
  };
}

export async function listTenants(options?: { includeInactive?: boolean }): Promise<TenantInfo[]> {
  let query = createAdminClient()
    .from("tenants")
    .select(TENANT_COLUMNS)
    .order("is_pusat", { ascending: false })
    .order("created_at", { ascending: true })
    .order("nama", { ascending: true });
  if (!options?.includeInactive) {
    query = query.eq("is_active", true);
  }
  const { data, error } = await query;
  if (error) throw new Error(`Gagal memuat daftar daerah: ${error.message}`);
  return ((data ?? []) as TenantDbRow[]).map(toTenantInfo);
}

export async function getPusatTenant(): Promise<TenantInfo> {
  "use cache";
  cacheTag("tenants", "tenant-pusat");
  cacheLife({ stale: 300, revalidate: 3600, expire: 86400 });
  const { data, error } = await createAdminClient()
    .from("tenants")
    .select(TENANT_COLUMNS)
    .eq("is_pusat", true)
    .maybeSingle();
  if (error || !data) {
    throw new Error("Tenant BMH Pusat tidak ditemukan di database.");
  }
  return toTenantInfo(data as TenantDbRow);
}

export async function getTenantBySlug(
  slug?: string | null,
  options?: { includeInactive?: boolean }
): Promise<TenantInfo | null> {
  const normalized = slug?.trim().toLowerCase() || PUSAT_SLUG;
  let query = createAdminClient()
    .from("tenants")
    .select(TENANT_COLUMNS)
    .eq("slug", normalized);
  if (!options?.includeInactive) {
    query = query.eq("is_active", true);
  }
  const { data, error } = await query.maybeSingle();
  if (error || !data) return null;
  return toTenantInfo(data as TenantDbRow);
}

export async function getTenantById(id: string): Promise<TenantInfo | null> {
  const { data, error } = await createAdminClient()
    .from("tenants")
    .select(TENANT_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (error || !data) return null;
  return toTenantInfo(data as TenantDbRow);
}
