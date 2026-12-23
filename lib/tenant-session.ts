import "server-only";
import { connection } from "next/server";
import { checkMemberAccess, type MemberTenantOption } from "@/lib/auth/member-access";
import { PUSAT_SLUG, type TenantInfo } from "@/lib/tenant";

/**
 * Mengembalikan slug daerah dari wilayah aktif akun yang sedang login.
 * Mengembalikan `null` untuk pengunjung anonim atau ketika wilayah aktif adalah Pusat.
 */
export async function getMyTenantSlug(): Promise<string | null> {
  await connection();
  try {
    const access = await checkMemberAccess();
    if (!access.user || !access.tenant || access.tenant.isPusat || access.tenant.slug === PUSAT_SLUG) {
      return null;
    }
    return access.tenant.slug;
  } catch {
    return null;
  }
}

/** Mengembalikan informasi tenant aktif milik akun yang sedang login; `null` bila belum login. */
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

/** Mengembalikan wilayah aktif beserta seluruh keanggotaan wilayah pengguna untuk switcher Navbar/Profil. */
export async function getMyMemberTenantContext(): Promise<{
  activeTenant: TenantInfo;
  memberships: MemberTenantOption[];
} | null> {
  await connection();
  try {
    const access = await checkMemberAccess();
    if (!access.user || !access.tenant) return null;
    return {
      activeTenant: access.tenant,
      memberships: access.memberships,
    };
  } catch {
    return null;
  }
}
