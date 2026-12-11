import "server-only";
import { cookies } from "next/headers";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ADMIN_TENANT_COOKIE, ALL_TENANTS_SCOPE, type TenantInfo } from "@/lib/tenant";
import { listTenants, toTenantInfo } from "@/lib/tenant-server";

export interface AdminContext {
  user: User;
  isSuperAdmin: boolean;
  /** Tenant asal dari akun admin yang login. */
  ownTenant: TenantInfo;
  /** Tenant aktif di workspace (null hanya ketika Super Admin memilih mode "Semua Daerah"). */
  activeTenant: TenantInfo | null;
  /** Shortcut activeTenant?.id ?? null. */
  activeTenantId: string | null;
  /** True ketika Super Admin sedang memantau seluruh daerah sekaligus. */
  isAllScope: boolean;
  /** Semua tenant (terisi untuk Super Admin; untuk Admin Daerah hanya berisi ownTenant). */
  allTenants: TenantInfo[];
}

interface ProfileWithTenantRow {
  role: string;
  tenant_id: string;
  tenants:
    | {
        id: string;
        slug: string;
        nama: string;
        kota: string | null;
        is_pusat: boolean;
        is_active: boolean;
      }
    | {
        id: string;
        slug: string;
        nama: string;
        kota: string | null;
        is_pusat: boolean;
        is_active: boolean;
      }[]
    | null;
}

/**
 * Konteks admin terotorisasi dari sesi saat ini:
 * - Memastikan user login, role === 'admin', dan tenant asalnya aktif.
 * - Admin Daerah SELALU terkunci ke ownTenant (mengabaikan cookie switcher).
 * - Super Admin Pusat boleh beralih antar tenant atau melihat scope 'all' (bila allowAllScope=true).
 */
export async function getAdminContext(options?: { allowAllScope?: boolean }): Promise<AdminContext | null> {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return null;

  const { data: profileData, error: profileError } = await createAdminClient()
    .from("profiles")
    .select("role, tenant_id, tenants(id, slug, nama, kota, is_pusat, is_active)")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || !profileData) return null;
  const row = profileData as unknown as ProfileWithTenantRow;
  if (row.role !== "admin") return null;

  const rawTenant = Array.isArray(row.tenants) ? row.tenants[0] : row.tenants;
  if (!rawTenant) return null;

  const ownTenant = toTenantInfo(rawTenant);
  if (!ownTenant.isPusat && !ownTenant.isActive) return null;

  const isSuperAdmin = ownTenant.isPusat && ownTenant.isActive;
  if (!isSuperAdmin) {
    return {
      user,
      isSuperAdmin: false,
      ownTenant,
      activeTenant: ownTenant,
      activeTenantId: ownTenant.id,
      isAllScope: false,
      allTenants: [ownTenant],
    };
  }

  const allTenants = await listTenants({ includeInactive: true });
  const cookieStore = await cookies();
  const scope = cookieStore.get(ADMIN_TENANT_COOKIE)?.value?.trim().toLowerCase();

  if (scope === ALL_TENANTS_SCOPE && options?.allowAllScope) {
    return {
      user,
      isSuperAdmin: true,
      ownTenant,
      activeTenant: null,
      activeTenantId: null,
      isAllScope: true,
      allTenants,
    };
  }

  const matched = scope ? allTenants.find((t) => t.slug === scope) : undefined;
  const activeTenant = matched ?? ownTenant;

  return {
    user,
    isSuperAdmin: true,
    ownTenant,
    activeTenant,
    activeTenantId: activeTenant.id,
    isAllScope: false,
    allTenants,
  };
}

/** Hanya Super Admin Pusat (null bila Admin Daerah atau non-admin). */
export async function requireSuperAdmin(): Promise<AdminContext | null> {
  const ctx = await getAdminContext({ allowAllScope: true });
  return ctx?.isSuperAdmin ? ctx : null;
}

/** Pastikan targetTenantId boleh diakses/diubah oleh admin pada konteks saat ini. */
export function assertTenantAccess(ctx: AdminContext, targetTenantId: string | null | undefined): boolean {
  if (!targetTenantId) return false;
  if (ctx.isSuperAdmin) return true;
  return ctx.ownTenant.id === targetTenantId;
}
