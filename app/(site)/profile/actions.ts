"use server";

import { cookies } from "next/headers";
import { revalidatePath, updateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkMemberAccess } from "@/lib/auth/member-access";
import { selfProfileSchemaFor } from "@/lib/profile-contact";
import { AVATAR_BUCKET, avatarFileError, avatarObjectPath } from "@/lib/avatar";
import { CONTENT_TAGS } from "@/lib/content/schema";
import { toUserRole } from "@/lib/user-schema";
import { MEMBER_TENANT_COOKIE, tenantHomePath } from "@/lib/tenant";
import { getTenantById, getTenantBySlug } from "@/lib/tenant-server";

export interface ProfileActionResult {
  success: boolean;
  error?: string;
  message?: string;
}

export interface SwitchMemberTenantResult {
  success: boolean;
  error?: string;
  slug?: string;
  homePath?: string;
}

/** Mengubah wilayah aktif anggota yang memiliki akses ke lebih dari satu tenant. */
export async function switchMemberTenantAction(slug: string): Promise<SwitchMemberTenantResult> {
  const cleanSlug = slug.trim().toLowerCase();
  if (!cleanSlug) return { success: false, error: "Wilayah tidak valid." };

  const access = await checkMemberAccess();
  if (!access.user) {
    return { success: false, error: "Sesi berakhir. Silakan masuk kembali." };
  }

  let allowed = access.memberships.some((m) => m.tenant.slug === cleanSlug);
  if (!allowed && access.isSuperAdmin) {
    const found = await getTenantBySlug(cleanSlug);
    allowed = Boolean(found && (found.isPusat || found.isActive));
  }
  if (!allowed) {
    return { success: false, error: "Anda tidak terdaftar pada wilayah tersebut." };
  }

  const cookieStore = await cookies();
  cookieStore.set(MEMBER_TENANT_COOKIE, cleanSlug, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });

  revalidatePath("/", "layout");
  return { success: true, slug: cleanSlug, homePath: tenantHomePath(cleanSlug) };
}

/** Field yang boleh diubah peserta. Email sengaja tidak dibaca dari form (akun login, diatur admin). */
const FIELDS = [
  "nama",
  "perwakilan_daerah",
  "jabatan",
  "ukuran_baju",
  "no_whatsapp",
  "rencana_kedatangan",
] as const;

/** Menyimpan data profil milik akun yang sedang login (tanpa email). */
export async function updateProfile(
  _prev: ProfileActionResult | null,
  formData: FormData
): Promise<ProfileActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Sesi berakhir. Silakan masuk kembali." };

  const db = createAdminClient();
  // Role `user` (belum peserta) tidak boleh mengisi data peserta: `nama` membuat profil tampil publik.
  const { data: account, error: roleError } = await db
    .from("profiles")
    .select("role, tenant_id")
    .eq("id", user.id)
    .maybeSingle();
  if (roleError) return { success: false, error: "Terjadi kesalahan saat menyimpan profil." };
  if (toUserRole(account?.role) === "user") {
    return {
      success: false,
      error: "Akun Anda belum terdaftar sebagai peserta. Hubungi panitia untuk menjadi peserta Rapat Kerja 2027.",
    };
  }

  // Akun yang hanya terdaftar di daerah tidak mengisi rencana kedatangan & ukuran baju.
  // Akun Nasional yang juga tertaut di daerah tetap dapat memperbarui kolom Nasionalnya.
  const tenant = account?.tenant_id ? await getTenantById(account.tenant_id) : null;
  let hasPusatMembership = tenant?.isPusat !== false;
  if (!hasPusatMembership) {
    try {
      const utmTable = db.from("user_tenant_memberships");
      if (typeof utmTable?.select === "function") {
        const { data: utmRows } = await utmTable
          .select("tenants(is_pusat)")
          .eq("user_id", user.id);
        if (Array.isArray(utmRows)) {
          hasPusatMembership = utmRows.some((r) => {
            const t = (r as { tenants?: { is_pusat?: boolean } | { is_pusat?: boolean }[] | null }).tenants;
            const info = Array.isArray(t) ? t[0] : t;
            return info?.is_pusat === true;
          });
        }
      }
    } catch {
      // Fallback ke primary tenant.
    }
  }
  const isPusat = hasPusatMembership;
  const fields = FIELDS.filter((f) => isPusat || (f !== "ukuran_baju" && f !== "rencana_kedatangan"));
  const parsed = selfProfileSchemaFor(isPusat).safeParse(
    Object.fromEntries(fields.map((f) => [f, formData.get(f)?.toString() ?? ""]))
  );
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }
  const values = parsed.data;

  try {
    const { error } = await createAdminClient().from("profiles").update(values).eq("id", user.id);
    if (error) {
      if (error.code === "23505") {
        return { success: false, error: "Peserta dengan nama dan perwakilan daerah ini sudah terdaftar." };
      }
      return { success: false, error: "Gagal menyimpan: " + error.message };
    }
  } catch (err) {
    console.error("Error updateProfile:", err);
    return { success: false, error: "Terjadi kesalahan saat menyimpan profil." };
  }

  revalidatePath("/profile");
  revalidatePath("/kedatangan-peserta");
  return { success: true, message: "Profil berhasil disimpan." };
}

/** Pemilik foto = akun yang sedang login. */
async function avatarOwner(): Promise<{ userId: string } | { error: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Sesi berakhir. Silakan masuk kembali." };
  return { userId: user.id };
}

/**
 * Mengunggah foto profil ke bucket 'avatars' (menimpa foto lama).
 * profiles.avatar_url diisi trigger storage.objects (migrasi 0017), bukan di sini.
 */
export async function uploadAvatar(formData: FormData): Promise<ProfileActionResult> {
  const file = formData.get("avatar");
  const invalid = avatarFileError(file);
  if (invalid) return { success: false, error: invalid };

  try {
    const owner = await avatarOwner();
    if ("error" in owner) return { success: false, error: owner.error };

    const { error } = await createAdminClient()
      .storage.from(AVATAR_BUCKET)
      .upload(avatarObjectPath(owner.userId), file as File, {
        upsert: true,
        contentType: (file as File).type,
        cacheControl: "3600",
      });
    if (error) return { success: false, error: "Gagal mengunggah foto: " + error.message };
  } catch (err) {
    console.error("Error uploadAvatar:", err);
    return { success: false, error: "Terjadi kesalahan saat mengunggah foto." };
  }

  updateTag(CONTENT_TAGS.hotel);
  revalidatePath("/", "layout");
  return { success: true, message: "Foto profil diperbarui." };
}

/** Menghapus foto profil; trigger mengosongkan profiles.avatar_url. */
export async function removeAvatar(): Promise<ProfileActionResult> {
  try {
    const owner = await avatarOwner();
    if ("error" in owner) return { success: false, error: owner.error };

    const { error } = await createAdminClient().storage.from(AVATAR_BUCKET).remove([avatarObjectPath(owner.userId)]);
    if (error) return { success: false, error: "Gagal menghapus foto: " + error.message };
  } catch (err) {
    console.error("Error removeAvatar:", err);
    return { success: false, error: "Terjadi kesalahan saat menghapus foto." };
  }

  updateTag(CONTENT_TAGS.hotel);
  revalidatePath("/", "layout");
  return { success: true, message: "Foto profil dihapus." };
}
