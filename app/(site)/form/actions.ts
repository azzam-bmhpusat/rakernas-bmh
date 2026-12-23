"use server";

import { cookies, headers } from "next/headers";
import { z } from "zod";
import { checkAdminScope } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { RAKERWIL_PASSWORD, usesRakerwilDefault } from "@/lib/participant-account";
import { isBanned } from "@/lib/user-row";
import * as supabaseServer from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { PUSAT_SLUG, type TenantInfo } from "@/lib/tenant";
import * as tenantServer from "@/lib/tenant-server";
import {
  PROFILE_COMPLETE_COLUMNS,
  isProfileComplete,
  isoToWibLocal,
  participantFormSchemaFor,
} from "@/lib/profile-contact";
import type { ProfileInitial } from "@/components/profile/profile-form";

const LOAD_LIMIT = 60;
const SUBMIT_LIMIT = 30;
const WINDOW_MS = 15 * 60_000;

/** Field yang boleh diisi lewat /form (email, nama, dan perwakilan daerah dikunci, tidak dibaca dari form). */
const FIELDS = [
  "jabatan",
  "ukuran_baju",
  "no_whatsapp",
  "rencana_kedatangan",
] as const;

const DAERAH_FIELDS = ["jabatan", "no_whatsapp"] as const;

const idSchema = z.uuid();

/** Role yang boleh mengisi data lewat formulir publik (/form: peserta, /form-data-direksi: direksi_pengurus). */
export type FormRole = "peserta" | "direksi_pengurus";
const roleSchema = z.enum(["peserta", "direksi_pengurus"]);

/** Profil yang sudah lengkap dikunci dari /form; perubahan lewat halaman Profil setelah login. */
const ALREADY_FILLED = "Data peserta ini sudah diisi lengkap. Untuk mengubahnya, masuk lalu buka halaman Profil.";

const FALLBACK_PUSAT: TenantInfo = {
  id: "pusat",
  slug: PUSAT_SLUG,
  nama: "BMH Pusat (Nasional)",
  kota: "Jakarta",
  isPusat: true,
  isActive: true,
};

async function resolveTargetTenant(daerahSlug?: string | null): Promise<TenantInfo | null> {
  const clean = daerahSlug?.trim().toLowerCase() || PUSAT_SLUG;
  if (typeof tenantServer.getTenantBySlug === "function") {
    try {
      const found = await tenantServer.getTenantBySlug(clean);
      if (found && typeof found.id === "string" && typeof found.isPusat === "boolean") {
        return found;
      }
      if (clean !== PUSAT_SLUG) return null;
    } catch {
      if (clean !== PUSAT_SLUG) return null;
    }
  }
  return clean === PUSAT_SLUG ? FALLBACK_PUSAT : null;
}

async function checkLoggedInTenantAllowed(targetSlug: string): Promise<string | null> {
  try {
    const cookieStore = await cookies();
    const hasSession =
      typeof cookieStore?.getAll === "function" &&
      cookieStore.getAll().some((c) => c.name.startsWith("sb-") && c.name.includes("-auth-token"));
    if (!hasSession || typeof supabaseServer.createClient !== "function") return null;
    const client = await supabaseServer.createClient();
    const scope = await checkAdminScope(client);
    const allowed =
      scope.allowedTenantSlugs && scope.allowedTenantSlugs.length > 0
        ? scope.allowedTenantSlugs
        : scope.tenantSlug
          ? [scope.tenantSlug]
          : [];
    if (scope.user && !scope.isSuperAdmin && allowed.length > 0 && !allowed.includes(targetSlug)) {
      return "Akses ditolak. Formulir ini bukan untuk wilayah Anda.";
    }
  } catch {
    // Abaikan jika dipanggil di lingkungan test tanpa cookie store penuh
  }
  return null;
}

/** Satu profil peserta (role peserta/direksi) beserta kolom kelengkapannya pada tenant tujuan. */
async function readParticipant(id: string, role: FormRole, tenantId: string) {
  const db = createAdminClient();
  if (tenantId !== FALLBACK_PUSAT.id) {
    try {
      const utmTable = db.from("user_tenant_memberships");
      if (typeof utmTable?.select === "function") {
        const { data: membership, error: membershipError } = await utmTable
          .select("role")
          .eq("user_id", id)
          .eq("tenant_id", tenantId)
          .eq("role", role)
          .maybeSingle();
        if (!membershipError && membership) {
          return db
            .from("profiles")
            .select(`email, ${PROFILE_COMPLETE_COLUMNS}`)
            .eq("id", id)
            .maybeSingle();
        }
        if (!membershipError && membership === null) {
          return { data: null, error: null };
        }
      }
    } catch {
      // Fallback ke query profiles langsung untuk mock/migrasi lama.
    }
  }
  let query = db
    .from("profiles")
    .select(`email, ${PROFILE_COMPLETE_COLUMNS}`)
    .eq("id", id)
    .eq("role", role);
  if (tenantId !== FALLBACK_PUSAT.id) {
    query = query.eq("tenant_id", tenantId);
  }
  return query.maybeSingle();
}

async function clientIp(): Promise<string> {
  const forwardedFor = (await headers()).get("x-forwarded-for");
  return forwardedFor ? forwardedFor.split(",")[0].trim() : "127.0.0.1";
}

export type LoadParticipantResult =
  | { success: true; initial: ProfileInitial }
  | { success: false; error: string };

/** Data profil satu peserta untuk mengisi formulir. */
export async function loadParticipant(
  id: string,
  role: FormRole,
  daerahSlug?: string
): Promise<LoadParticipantResult> {
  if (!checkRateLimit(`form-load:${await clientIp()}`, LOAD_LIMIT, WINDOW_MS)) {
    return { success: false, error: "Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi." };
  }
  if (!idSchema.safeParse(id).success || !roleSchema.safeParse(role).success) {
    return { success: false, error: "Peserta tidak ditemukan." };
  }

  const targetTenant = await resolveTargetTenant(daerahSlug);
  if (!targetTenant) return { success: false, error: "Wilayah tidak ditemukan." };

  const denied = await checkLoggedInTenantAllowed(targetTenant.slug);
  if (denied) return { success: false, error: denied };

  const { data, error } = await readParticipant(id, role, targetTenant.id);
  if (error) return { success: false, error: "Gagal memuat data peserta. Coba lagi." };
  if (!data) return { success: false, error: "Peserta tidak ditemukan." };
  if (isProfileComplete(data, { daerah: !targetTenant.isPusat })) {
    return { success: false, error: ALREADY_FILLED };
  }

  return {
    success: true,
    initial: {
      email: data.email ?? "",
      nama: data.nama ?? "",
      perwakilanDaerah: data.perwakilan_daerah ?? "",
      jabatan: data.jabatan ?? "",
      ukuranBaju: data.ukuran_baju ?? "",
      noWhatsapp: data.no_whatsapp ?? "",
      rencanaKedatangan: isoToWibLocal(data.rencana_kedatangan),
    },
  };
}

export interface SubmitParticipantResult {
  success: boolean;
  error?: string;
  email?: string;
  regionalPassword?: string;
}

/** Menyimpan data profil peserta dari /form. Semua field wajib. */
export async function submitParticipantForm(
  _prev: SubmitParticipantResult | null,
  formData: FormData
): Promise<SubmitParticipantResult> {
  if (!checkRateLimit(`form-submit:${await clientIp()}`, SUBMIT_LIMIT, WINDOW_MS)) {
    return { success: false, error: "Terlalu banyak pengiriman. Tunggu sebentar lalu coba lagi." };
  }

  const id = formData.get("id")?.toString() ?? "";
  if (!idSchema.safeParse(id).success) return { success: false, error: "Pilih nama peserta terlebih dahulu." };
  const roleParsed = roleSchema.safeParse(formData.get("role")?.toString());
  if (!roleParsed.success) return { success: false, error: "Formulir tidak valid." };
  const role = roleParsed.data;

  const targetTenant = await resolveTargetTenant(formData.get("daerahSlug")?.toString());
  if (!targetTenant) return { success: false, error: "Wilayah tidak ditemukan." };
  if (role === "direksi_pengurus" && !targetTenant.isPusat) {
    return { success: false, error: "Formulir tidak valid." };
  }

  const denied = await checkLoggedInTenantAllowed(targetTenant.slug);
  if (denied) return { success: false, error: denied };

  const activeFields = targetTenant.isPusat ? FIELDS : DAERAH_FIELDS;
  const raw = Object.fromEntries(activeFields.map((f) => [f, formData.get(f)?.toString() ?? ""]));
  const parsed = participantFormSchemaFor(targetTenant.isPusat).safeParse(raw);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }

  try {
    // Tolak juga di server: daftar di browser bisa saja sudah usang atau dilewati.
    const current = await readParticipant(id, role, targetTenant.id);
    if (current.error) return { success: false, error: "Gagal memeriksa data peserta. Coba lagi." };
    if (!current.data) return { success: false, error: "Peserta tidak ditemukan." };
    if (isProfileComplete(current.data, { daerah: !targetTenant.isPusat })) {
      return { success: false, error: ALREADY_FILLED };
    }

    const db = createAdminClient();
    let updateQuery = db
      .from("profiles")
      .update(parsed.data)
      .eq("id", id);
    let updatedByMembership = false;
    if (targetTenant.id !== FALLBACK_PUSAT.id) {
      try {
        const utmTable = db.from("user_tenant_memberships");
        if (typeof utmTable?.select === "function") {
          const { data: membership, error: membershipError } = await utmTable
            .select("role")
            .eq("user_id", id)
            .eq("tenant_id", targetTenant.id)
            .eq("role", role)
            .maybeSingle();
          if (!membershipError && membership) {
            updatedByMembership = true;
          } else if (!membershipError && membership === null) {
            return { success: false, error: "Peserta tidak ditemukan." };
          }
        }
      } catch {
        // Fallback ke filter kolom profiles untuk mock/migrasi lama.
      }
    }
    if (!updatedByMembership) {
      updateQuery = updateQuery.eq("role", role);
      if (targetTenant.id !== FALLBACK_PUSAT.id) {
        updateQuery = updateQuery.eq("tenant_id", targetTenant.id);
      }
    }
    const { data, error } = await updateQuery.select("email").maybeSingle();
    if (error) {
      if (error.code === "23505") {
        return { success: false, error: "Peserta dengan nama dan perwakilan daerah ini sudah terdaftar." };
      }
      return { success: false, error: "Gagal menyimpan: " + error.message };
    }
    if (!data?.email) return { success: false, error: "Peserta tidak ditemukan." };
    if (!targetTenant.isPusat && role === "peserta") {
      try {
        const { data: auth, error: authError } = await db.auth.admin.getUserById(id);
        const user = auth?.user;
        if (
          !authError &&
          user?.id === id &&
          user.email === data.email &&
          !isBanned(user.banned_until) &&
          usesRakerwilDefault(user, targetTenant.id)
        ) {
          return { success: true, email: data.email, regionalPassword: RAKERWIL_PASSWORD };
        }
      } catch {
        // Profil sudah tersimpan. Jika Auth tidak tersedia, cukup tampilkan email.
      }
    }
    return { success: true, email: data.email };
  } catch (err) {
    console.error("Error submitParticipantForm:", err);
    return { success: false, error: "Terjadi kesalahan saat mengirim data." };
  }
}
