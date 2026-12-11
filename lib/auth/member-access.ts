import "server-only";
import type { User } from "@supabase/supabase-js";
import { checkAdmin } from "@/lib/auth/admin";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { type TenantInfo } from "@/lib/tenant";
import { getPusatTenant, toTenantInfo } from "@/lib/tenant-server";
import { hasSiteWideAccess, toUserRole } from "@/lib/user-schema";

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
  keterangan_kehadiran: string | null;
};

export type MemberAccess = {
  user: User | null;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  status: MemberAccessStatus;
  profile: MemberProfile | null;
  tenantId: string | null;
  tenant: TenantInfo | null;
};

/**
 * Aturan akses halaman anggota (dipakai ProfileGate dan server action halaman tersebut):
 * admin, direksi & pengurus, pengawas & pembina, tamu undangan, pengisi acara, peserta -> ok
 * (tanpa syarat kelengkapan profil); role `user` (akun Google baru) -> not_participant.
 * Akun daerah yang daerahnya nonaktif ditolak (`not_participant`).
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
    };
  }

  // Kolom no_whatsapp / rencana_kedatangan / nama_google privat: dibaca server-side untuk akun sendiri saja.
  const { data } = await createAdminClient()
    .from("profiles")
    .select(
      "role, tenant_id, nama, nama_google, perwakilan_daerah, jabatan, ukuran_baju, no_whatsapp, rencana_kedatangan, keterangan_kehadiran, tenants(id, slug, nama, kota, is_pusat, is_active)"
    )
    .eq("id", user.id)
    .maybeSingle();

  const raw = data as (MemberProfile & {
    tenants?:
      | { id: string; slug: string; nama: string; kota: string | null; is_pusat: boolean; is_active: boolean }
      | { id: string; slug: string; nama: string; kota: string | null; is_pusat: boolean; is_active: boolean }[]
      | null;
  }) | null;

  const rawTenant = raw?.tenants ? (Array.isArray(raw.tenants) ? raw.tenants[0] : raw.tenants) : null;
  const tenant = rawTenant ? toTenantInfo(rawTenant) : await getPusatTenant();
  const tenantId = tenant.id;
  const isSuperAdmin = isAdmin && tenant.isPusat && tenant.isActive;
  const profile: MemberProfile | null = raw
    ? {
        role: raw.role,
        tenant_id: raw.tenant_id ?? tenantId,
        nama: raw.nama,
        nama_google: raw.nama_google,
        perwakilan_daerah: raw.perwakilan_daerah,
        jabatan: raw.jabatan,
        ukuran_baju: raw.ukuran_baju,
        no_whatsapp: raw.no_whatsapp,
        rencana_kedatangan: raw.rencana_kedatangan,
        keterangan_kehadiran: raw.keterangan_kehadiran,
      }
    : null;

  if (!tenant.isPusat && !tenant.isActive) {
    return {
      user,
      isAdmin: false,
      isSuperAdmin: false,
      status: "not_participant",
      profile,
      tenantId,
      tenant,
    };
  }

  if (isAdmin) {
    return { user, isAdmin, isSuperAdmin, status: "ok", profile, tenantId, tenant };
  }
  const role = toUserRole(profile?.role);
  if (hasSiteWideAccess(role)) {
    return { user, isAdmin, isSuperAdmin: false, status: "ok", profile, tenantId, tenant };
  }
  if (role === "user") {
    return { user, isAdmin, isSuperAdmin: false, status: "not_participant", profile, tenantId, tenant };
  }
  return { user, isAdmin, isSuperAdmin: false, status: "ok", profile, tenantId, tenant };
}
