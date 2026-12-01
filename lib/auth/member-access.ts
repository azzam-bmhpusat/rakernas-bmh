import "server-only";
import type { User } from "@supabase/supabase-js";
import { checkAdmin } from "@/lib/auth/admin";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isProfileComplete } from "@/lib/profile-contact";
import { hasSiteWideAccess, toUserRole } from "@/lib/user-schema";

export type MemberAccessStatus = "ok" | "login" | "not_participant" | "incomplete";

export type MemberProfile = {
  role: string | null;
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
  status: MemberAccessStatus;
  profile: MemberProfile | null;
};

/**
 * Aturan akses halaman anggota (dipakai ProfileGate dan server action halaman tersebut):
 * admin, direksi & pengurus, pengawas & pembina, tamu undangan, pengisi acara -> ok;
 * role `user` (akun Google baru) -> not_participant; peserta dengan profil belum lengkap -> incomplete.
 */
export async function checkMemberAccess(): Promise<MemberAccess> {
  const { user, isAdmin } = await checkAdmin(await createClient());
  if (!user) return { user: null, isAdmin: false, status: "login", profile: null };

  // Kolom no_whatsapp / rencana_kedatangan / nama_google privat: dibaca server-side untuk akun sendiri saja.
  const { data } = await createAdminClient()
    .from("profiles")
    .select("role, nama, nama_google, perwakilan_daerah, jabatan, ukuran_baju, no_whatsapp, rencana_kedatangan, keterangan_kehadiran")
    .eq("id", user.id)
    .maybeSingle();
  const profile = (data as MemberProfile | null) ?? null;

  if (isAdmin) return { user, isAdmin, status: "ok", profile };
  const role = toUserRole(profile?.role);
  if (hasSiteWideAccess(role)) return { user, isAdmin, status: "ok", profile };
  if (role === "user") return { user, isAdmin, status: "not_participant", profile };
  if (!isProfileComplete(profile)) return { user, isAdmin, status: "incomplete", profile };
  return { user, isAdmin, status: "ok", profile };
}
