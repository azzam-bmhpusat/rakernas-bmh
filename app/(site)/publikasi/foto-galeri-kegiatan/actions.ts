"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath, updateTag } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { assertTenantAccess, getAdminContext } from "@/lib/auth/admin-context";
import { checkMemberAccess } from "@/lib/auth/member-access";
import {
  CONTENT_BUCKET,
  CONTENT_TAGS,
  contentTag,
  KONTRIBUSI_PREFIX,
  contentImageError,
  idSchema,
  type ContentResult,
} from "@/lib/content/schema";

const GALERI_PATHS = ["/publikasi/foto-galeri-kegiatan", "/publikasi/foto-galeri-kegiatan/kontributor"];
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

function refresh(tenantId?: string | null, isPusat = true) {
  if (tenantId) updateTag(contentTag("kontribusi", tenantId));
  if (!tenantId || isPusat) updateTag(CONTENT_TAGS.kontribusi);
  for (const p of GALERI_PATHS) revalidatePath(p);
}

/** Nama yang tampil di bawah foto: nama profil, lalu nama Google, lalu bagian depan email. */
function uploaderName(profile: { nama: string | null; nama_google: string | null } | null, email: string | undefined): string {
  const name = profile?.nama?.trim() || profile?.nama_google?.trim() || email?.split("@")[0]?.trim() || "Kontributor";
  return name.slice(0, 120);
}

/** Kirim satu foto kontributor pada tenant akun pengirim. */
export async function uploadContribution(formData: FormData): Promise<ContentResult> {
  const { user, status, profile, tenantId, tenant } = await checkMemberAccess();
  if (!user || status === "login") return { success: false, error: "Sesi berakhir. Silakan login ulang." };
  if (status === "not_participant" || !tenantId) return { success: false, error: "Akun Anda belum terdaftar sebagai peserta." };

  const file = formData.get("foto");
  const fileError = contentImageError(file);
  if (fileError || !(file instanceof File)) return { success: false, error: fileError ?? "Pilih foto terlebih dahulu." };

  const path = `${KONTRIBUSI_PREFIX}/${user.id}/${randomUUID()}.${EXT[file.type]}`;
  const db = createAdminClient();
  const { error: uploadError } = await db.storage
    .from(CONTENT_BUCKET)
    .upload(path, file, { contentType: file.type, cacheControl: "31536000", upsert: false });
  if (uploadError) return { success: false, error: "Gagal mengunggah foto. Coba lagi." };

  const { error } = await db.from("gallery_contributions").insert({
    tenant_id: tenantId,
    uploader_id: user.id,
    uploader_name: uploaderName(profile, user.email),
    storage_path: path,
  });
  if (error) {
    await db.storage.from(CONTENT_BUCKET).remove([path]);
    return { success: false, error: "Gagal menyimpan foto. Coba lagi." };
  }

  refresh(tenantId, tenant?.isPusat ?? false);
  return { success: true };
}

/** Hapus foto kontributor: hanya admin pada tenant foto tsb (atau Super Admin). */
export async function deleteContribution(rawId: unknown): Promise<ContentResult> {
  const ctx = await getAdminContext({ allowAllScope: true });
  if (!ctx) {
    return { success: false, error: "Hanya admin yang dapat menghapus foto." };
  }
  const id = idSchema.safeParse(rawId);
  if (!id.success) return { success: false, error: "Data tidak valid." };

  const db = createAdminClient();
  const { data: existing } = await db
    .from("gallery_contributions")
    .select("id, tenant_id, storage_path")
    .eq("id", id.data)
    .maybeSingle();
  if (!existing) return { success: false, error: "Foto tidak ditemukan." };
  if (!assertTenantAccess(ctx, existing.tenant_id as string)) {
    return { success: false, error: "Akses ditolak. Foto milik wilayah lain." };
  }

  const { data, error } = await db
    .from("gallery_contributions")
    .delete()
    .eq("id", id.data)
    .eq("tenant_id", existing.tenant_id as string)
    .select("storage_path")
    .maybeSingle();
  if (error) return { success: false, error: "Gagal menghapus foto. Coba lagi." };
  if (!data) return { success: false, error: "Foto tidak ditemukan." };
  await db.storage.from(CONTENT_BUCKET).remove([data.storage_path as string]);

  const targetTenant = ctx.allTenants.find((t) => t.id === existing.tenant_id);
  refresh(existing.tenant_id as string, targetTenant?.isPusat ?? false);
  return { success: true };
}
