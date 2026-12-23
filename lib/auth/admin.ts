import type { SupabaseClient, User } from "@supabase/supabase-js";

/** Klien minimal yang dibutuhkan untuk cek admin (memudahkan pengujian). */
export type AdminCheckClient = Pick<SupabaseClient, "auth" | "rpc">;

/** Hasil cek untuk klien berbasis sesi (cookie): pengguna masuk, dan apakah role-nya admin. */
export interface AdminCheck {
  user: User | null;
  isAdmin: boolean;
}

/** Hasil cek scope admin lengkap dari RPC get_my_admin_scope (dipakai middleware). */
export interface AdminScopeCheck extends AdminCheck {
  isSuperAdmin: boolean;
  tenantSlug: string | null;
  tenantActive: boolean;
  allowedTenantSlugs: string[];
  adminTenantSlugs: string[];
}

/**
 * Memeriksa sesi saat ini. `isAdmin` hanya true bila pengguna masuk DAN `public.is_admin()`
 * (role 'admin' di tabel profiles/user_tenant_memberships dengan tenant aktif) bernilai true. Gagal = bukan admin (fail-closed).
 */
export async function checkAdmin(supabase: AdminCheckClient): Promise<AdminCheck> {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return { user: null, isAdmin: false };

  const { data, error: rpcError } = await supabase.rpc("is_admin");
  return { user, isAdmin: !rpcError && data === true };
}

/** Memeriksa sesi + scope tenant (super admin vs admin daerah + daftar tenant keanggotaan) dalam satu panggilan RPC. */
export async function checkAdminScope(supabase: AdminCheckClient): Promise<AdminScopeCheck> {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) {
    return {
      user: null,
      isAdmin: false,
      isSuperAdmin: false,
      tenantSlug: null,
      tenantActive: false,
      allowedTenantSlugs: [],
      adminTenantSlugs: [],
    };
  }

  const { data, error: rpcError } = await supabase.rpc("get_my_admin_scope");
  if (rpcError || !Array.isArray(data) || data.length === 0) {
    return {
      user,
      isAdmin: false,
      isSuperAdmin: false,
      tenantSlug: null,
      tenantActive: false,
      allowedTenantSlugs: [],
      adminTenantSlugs: [],
    };
  }
  const row = data[0] as {
    is_admin?: boolean;
    is_super_admin?: boolean;
    tenant_slug?: string | null;
    tenant_active?: boolean;
    allowed_tenant_slugs?: string[] | null;
    admin_tenant_slugs?: string[] | null;
  };
  const tenantSlug = row.tenant_slug ?? null;
  const isAdmin = row.is_admin === true;
  const allowedTenantSlugs = Array.isArray(row.allowed_tenant_slugs)
    ? row.allowed_tenant_slugs.filter((s): s is string => typeof s === "string" && s.length > 0)
    : tenantSlug
      ? [tenantSlug]
      : [];
  const adminTenantSlugs = Array.isArray(row.admin_tenant_slugs)
    ? row.admin_tenant_slugs.filter((s): s is string => typeof s === "string" && s.length > 0)
    : isAdmin && tenantSlug
      ? [tenantSlug]
      : [];
  return {
    user,
    isAdmin,
    isSuperAdmin: row.is_super_admin === true,
    tenantSlug,
    tenantActive: row.tenant_active === true,
    allowedTenantSlugs,
    adminTenantSlugs,
  };
}

/** Pengguna yang sedang masuk bila ia admin, selain itu `null`. */
export async function getAdminUser(supabase: AdminCheckClient): Promise<User | null> {
  const { user, isAdmin } = await checkAdmin(supabase);
  return isAdmin ? user : null;
}
