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

interface TenantJoin {
  id: string;
  slug: string;
  nama: string;
  kota: string | null;
  is_pusat: boolean;
  is_active: boolean;
}

interface ProfileWithTenantRow {
  role: string;
  tenant_id: string;
  tenants: TenantJoin | TenantJoin[] | null;
}

interface MembershipWithTenantRow {
  role: string;
  tenant_id: string;
  tenants: TenantJoin | TenantJoin[] | null;
}

async function resolveAdminTenants(userId: string): Promise<TenantInfo[]> {
  const db = createAdminClient();
  const seen = new Map<string, TenantInfo>();

  try {
    const query = db.from("user_tenant_memberships");
    if (typeof query?.select === "function") {
      const { data: membershipData, error: membershipError } = await query
        .select("role, tenant_id, tenants(id, slug, nama, kota, is_pusat, is_active)")
        .eq("user_id", userId)
        .eq("role", "admin");

      if (!membershipError && Array.isArray(membershipData)) {
        for (const raw of membershipData as unknown as MembershipWithTenantRow[]) {
          const rawTenant = Array.isArray(raw.tenants) ? raw.tenants[0] : raw.tenants;
          if (!rawTenant) continue;
          const info = toTenantInfo(rawTenant);
          if (info.isPusat || info.isActive) {
            seen.set(info.id, info);
          }
        }
      }
    }
  } catch {
    // Fallback to profiles query below if memberships table is unavailable in legacy mocks/migrations.
  }

  if (seen.size > 0) {
    return Array.from(seen.values()).sort((a, b) => {
      if (a.isPusat !== b.isPusat) return a.isPusat ? -1 : 1;
      return a.nama.localeCompare(b.nama, "id");
    });
  }

  const { data: profileData, error: profileError } = await db
    .from("profiles")
    .select("role, tenant_id, tenants!profiles_tenant_id_fkey(id, slug, nama, kota, is_pusat, is_active)")
    .eq("id", userId)
    .maybeSingle();

  if (profileError || !profileData) return [];
  const row = profileData as unknown as ProfileWithTenantRow;
  if (row.role !== "admin") return [];

  const rawTenant = Array.isArray(row.tenants) ? row.tenants[0] : row.tenants;
  if (!rawTenant) return [];

  const ownTenant = toTenantInfo(rawTenant);
  if (!ownTenant.isPusat && !ownTenant.isActive) return [];
  return [ownTenant];
}

/**
 * Konteks admin terotorisasi dari sesi saat ini:
 * - Memastikan user login dan memiliki keanggotaan role === 'admin' pada tenant aktif.
 * - Admin 1 Daerah terkunci ke daerah tersebut (mengabaikan cookie switcher).
 * - Admin >1 Daerah non-pusat hanya boleh beralih antar daerah yang ia kelola (tanpa mode 'all').
 * - Super Admin Pusat boleh beralih antar tenant atau melihat scope 'all' (bila allowAllScope=true).
 */
export async function getAdminContext(options?: { allowAllScope?: boolean }): Promise<AdminContext | null> {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return null;

  const adminTenants = await resolveAdminTenants(user.id);
  if (adminTenants.length === 0) return null;

  const pusatAdminTenant = adminTenants.find((t) => t.isPusat && t.isActive);
  const isSuperAdmin = Boolean(pusatAdminTenant);

  if (!isSuperAdmin) {
    const ownTenant = adminTenants[0];
    if (adminTenants.length === 1) {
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

    const cookieStore = await cookies();
    const scope = cookieStore.get(ADMIN_TENANT_COOKIE)?.value?.trim().toLowerCase();
    const matched = scope ? adminTenants.find((t) => t.slug === scope) : undefined;
    const activeTenant = matched ?? ownTenant;

    return {
      user,
      isSuperAdmin: false,
      ownTenant,
      activeTenant,
      activeTenantId: activeTenant.id,
      isAllScope: false,
      allTenants: adminTenants,
    };
  }

  const ownTenant = pusatAdminTenant!;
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
  return ctx.allTenants.some((t) => t.id === targetTenantId);
}
