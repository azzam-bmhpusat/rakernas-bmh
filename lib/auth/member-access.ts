import "server-only";
import { cookies } from "next/headers";
import type { User } from "@supabase/supabase-js";
import { checkAdmin } from "@/lib/auth/admin";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { MEMBER_TENANT_COOKIE, type TenantInfo } from "@/lib/tenant";
import { getPusatTenant, getTenantBySlug, toTenantInfo } from "@/lib/tenant-server";
import { hasSiteWideAccess, toUserRole, type UserRole } from "@/lib/user-schema";

export type MemberAccessStatus = "ok" | "login" | "not_participant";

export type MemberProfile = {
  role: string | null;
  tenant_id: string | null;
  nama: string | null;
  nama_google: string | null;
  perwakilan_daerah: string | null;
  jabatan: string | null;
  ukuran_baju: string | null;
  no_whatsapp: string | null;
  rencana_kedatangan: string | null;
};

export interface MemberTenantOption {
  tenant: TenantInfo;
  role: UserRole;
  isPrimary: boolean;
}

export type MemberAccess = {
  user: User | null;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  status: MemberAccessStatus;
  profile: MemberProfile | null;
  tenantId: string | null;
  tenant: TenantInfo | null;
  memberships: MemberTenantOption[];
  primaryTenantId: string | null;
  hasPusatMembership: boolean;
};

interface TenantDbShape {
  id: string;
  slug: string;
  nama: string;
  kota: string | null;
  is_pusat: boolean;
  is_active: boolean;
}

function unwrapTenant(raw: TenantDbShape | TenantDbShape[] | null | undefined): TenantInfo | null {
  if (!raw) return null;
  const row = Array.isArray(raw) ? raw[0] : raw;
  return row ? toTenantInfo(row) : null;
}

async function readMemberCookieSlug(): Promise<string | null> {
  try {
    const store = await cookies();
    const raw = store.get(MEMBER_TENANT_COOKIE)?.value?.trim().toLowerCase();
    return raw || null;
  } catch {
    return null;
  }
}

/**
 * Aturan akses halaman anggota (dipakai ProfileGate dan server action halaman tersebut):
 * admin, direksi & pengurus, pengawas & pembina, tamu undangan, pengisi acara, peserta -> ok
 * (tanpa syarat kelengkapan profil); role `user` (akun Google baru) -> not_participant.
 * Mendukung keanggotaan multi-tenant lewat `user_tenant_memberships` dan cookie `member_active_tenant`.
 */
export async function checkMemberAccess(): Promise<MemberAccess> {
  const { user, isAdmin } = await checkAdmin(await createClient());
  if (!user) {
    return {
      user: null,
      isAdmin: false,
      isSuperAdmin: false,
      status: "login",
      profile: null,
      tenantId: null,
      tenant: null,
      memberships: [],
      primaryTenantId: null,
      hasPusatMembership: false,
    };
  }

  const db = createAdminClient();
  // Kolom no_whatsapp / rencana_kedatangan / nama_google privat: dibaca server-side untuk akun sendiri saja.
  const { data } = await db
    .from("profiles")
    .select(
      "role, tenant_id, nama, nama_google, perwakilan_daerah, jabatan, ukuran_baju, no_whatsapp, rencana_kedatangan, tenants!profiles_tenant_id_fkey(id, slug, nama, kota, is_pusat, is_active)"
    )
    .eq("id", user.id)
    .maybeSingle();

  const raw = data as (MemberProfile & {
    tenants?: TenantDbShape | TenantDbShape[] | null;
  }) | null;

  const primaryTenant = unwrapTenant(raw?.tenants) ?? (await getPusatTenant());
  const primaryTenantId = raw?.tenant_id ?? primaryTenant.id;
  const primaryRole = toUserRole(raw?.role);

  const membershipMap = new Map<string, MemberTenantOption>();
  try {
    const utmTable = db.from("user_tenant_memberships");
    if (typeof utmTable?.select === "function") {
      const { data: utmRows, error: utmError } = await utmTable
        .select("tenant_id, role, tenants(id, slug, nama, kota, is_pusat, is_active)")
        .eq("user_id", user.id);

      if (!utmError && Array.isArray(utmRows)) {
        for (const m of utmRows as unknown as {
          tenant_id: string;
          role: string;
          tenants?: TenantDbShape | TenantDbShape[] | null;
        }[]) {
          const t = unwrapTenant(m.tenants);
          if (!t) continue;
          if (!t.isPusat && !t.isActive) continue;
          membershipMap.set(t.id, {
            tenant: t,
            role: toUserRole(m.role),
            isPrimary: t.id === primaryTenantId,
          });
        }
      }
    }
  } catch {
    // Fallback to primary profile tenant below.
  }

  if (membershipMap.size === 0 && (primaryTenant.isPusat || primaryTenant.isActive)) {
    membershipMap.set(primaryTenant.id, {
      tenant: primaryTenant,
      role: primaryRole,
      isPrimary: true,
    });
  }

  const memberships = Array.from(membershipMap.values()).sort((a, b) => {
    if (a.tenant.isPusat !== b.tenant.isPusat) return a.tenant.isPusat ? -1 : 1;
    if (a.isPrimary !== b.isPrimary) return a.isPrimary ? -1 : 1;
    return a.tenant.nama.localeCompare(b.tenant.nama, "id");
  });

  const isSuperAdmin =
    isAdmin &&
    memberships.some((m) => m.role === "admin" && m.tenant.isPusat && m.tenant.isActive);
  const hasPusatMembership = memberships.some((m) => m.tenant.isPusat);

  const cookieSlug = await readMemberCookieSlug();
  let activeMembership = cookieSlug
    ? memberships.find((m) => m.tenant.slug === cookieSlug)
    : undefined;
  let activeTenant: TenantInfo | null = activeMembership?.tenant ?? null;

  if (!activeTenant && isSuperAdmin && cookieSlug) {
    activeTenant = await getTenantBySlug(cookieSlug);
  }

  if (!activeMembership && !activeTenant) {
    activeMembership =
      memberships.find((m) => m.isPrimary) ?? memberships[0] ?? undefined;
    activeTenant = activeMembership?.tenant ?? primaryTenant;
  }

  const tenant = activeTenant ?? primaryTenant;
  const tenantId = tenant.id;
  const effectiveRole = activeMembership?.role ?? (isSuperAdmin ? "admin" : primaryRole);

  const profile: MemberProfile | null = raw
    ? {
        role: effectiveRole,
        tenant_id: raw.tenant_id ?? primaryTenantId,
        nama: raw.nama,
        nama_google: raw.nama_google,
        perwakilan_daerah: raw.perwakilan_daerah,
        jabatan: raw.jabatan,
        ukuran_baju: raw.ukuran_baju,
        no_whatsapp: raw.no_whatsapp,
        rencana_kedatangan: raw.rencana_kedatangan,
      }
    : null;

  if (memberships.length === 0 || (!tenant.isPusat && !tenant.isActive)) {
    return {
      user,
      isAdmin: false,
      isSuperAdmin: false,
      status: "not_participant",
      profile,
      tenantId,
      tenant,
      memberships,
      primaryTenantId,
      hasPusatMembership,
    };
  }

  if (isAdmin && (isSuperAdmin || activeMembership?.role === "admin")) {
    return {
      user,
      isAdmin,
      isSuperAdmin,
      status: "ok",
      profile,
      tenantId,
      tenant,
      memberships,
      primaryTenantId,
      hasPusatMembership,
    };
  }
  if (hasSiteWideAccess(effectiveRole)) {
    return {
      user,
      isAdmin,
      isSuperAdmin,
      status: "ok",
      profile,
      tenantId,
      tenant,
      memberships,
      primaryTenantId,
      hasPusatMembership,
    };
  }
  if (effectiveRole === "user") {
    return {
      user,
      isAdmin,
      isSuperAdmin,
      status: "not_participant",
      profile,
      tenantId,
      tenant,
      memberships,
      primaryTenantId,
      hasPusatMembership,
    };
  }
  return {
    user,
    isAdmin,
    isSuperAdmin,
    status: "ok",
    profile,
    tenantId,
    tenant,
    memberships,
    primaryTenantId,
    hasPusatMembership,
  };
}
