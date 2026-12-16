import "server-only";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { checkAdminScope } from "@/lib/auth/admin";
import { checkMemberAccess } from "@/lib/auth/member-access";
import { PUSAT_SLUG, type TenantInfo } from "@/lib/tenant";

/**
 * Mengembalikan slug daerah milik akun yang sedang login (non-Super Admin Pusat).
 * Mengembalikan `null` untuk pengunjung anonim, akun Pusat, maupun Super Admin Pusat.
 */
export async function getMyTenantSlug(): Promise<string | null> {
  await connection();
  try {
    const supabase = await createClient();
    const scope = await checkAdminScope(supabase);
    if (!scope.user || scope.isSuperAdmin || !scope.tenantSlug || scope.tenantSlug === PUSAT_SLUG) {
      return null;
    }
    return scope.tenantSlug;
  } catch {
    return null;
  }
}

/** Mengembalikan informasi tenant milik akun yang sedang login; `null` bila belum login. */
export async function getMyActiveTenant(): Promise<TenantInfo | null> {
  await connection();
  try {
    const access = await checkMemberAccess();
    if (!access.user || !access.tenant) return null;
    return access.tenant;
  } catch {
    return null;
  }
}
