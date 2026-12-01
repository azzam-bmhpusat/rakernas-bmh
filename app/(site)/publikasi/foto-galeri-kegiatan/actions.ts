"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath, updateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAdminUser } from "@/lib/auth/admin";
import { checkMemberAccess } from "@/lib/auth/member-access";
import {
  CONTENT_BUCKET, CONTENT_TAGS, KONTRIBUSI_PREFIX, contentImageError, idSchema, type ContentResult,
} from "@/lib/content/schema";

const GALERI_PATHS = ["/publikasi/foto-galeri-kegiatan", "/publikasi/foto-galeri-kegiatan/kontributor"];
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

function refresh() {
  updateTag(CONTENT_TAGS.kontribusi);
  for (const p of GALERI_PATHS) revalidatePath(p);
}

/** Nama yang tampil di bawah foto: nama profil, lalu nama Google, lalu bagian depan email. */
function uploaderName(profile: { nama: string | null; nama_google: string | null } | null, email: string | undefined): string {
  const name = profile?.nama?.trim() || profile?.nama_google?.trim() || email?.split("@")[0]?.trim() || "Kontributor";
  return name.slice(0, 120);
}

/** Kirim satu foto kontributor. Aturan akses sama dengan halaman galeri (ProfileGate). */
export async function uploadContribution(formData: FormData): Promise<ContentResult> {
  const { user, status, profile } = await checkMemberAccess();
  if (!user || status === "login") return { success: false, error: "Sesi berakhir. Silakan login ulang." };
  if (status === "not_participant") return { success: false, error: "Akun Anda belum terdaftar sebagai peserta." };
  if (status === "incomplete") return { success: false, error: "Lengkapi profil Anda terlebih dahulu." };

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
    uploader_id: user.id,
    uploader_name: uploaderName(profile, user.email),
    storage_path: path,
  });
  if (error) {
    await db.storage.from(CONTENT_BUCKET).remove([path]);
    return { success: false, error: "Gagal menyimpan foto. Coba lagi." };
  }

  refresh();
  return { success: true };
}

/** Hapus foto kontributor: hanya admin. */
export async function deleteContribution(rawId: unknown): Promise<ContentResult> {
  if (!(await getAdminUser(await createClient()))) {
    return { success: false, error: "Hanya admin yang dapat menghapus foto." };
  }
  const id = idSchema.safeParse(rawId);
  if (!id.success) return { success: false, error: "Data tidak valid." };

  const db = createAdminClient();
  const { data, error } = await db.from("gallery_contributions").delete().eq("id", id.data).select("storage_path").maybeSingle();
  if (error) return { success: false, error: "Gagal menghapus foto. Coba lagi." };
  if (!data) return { success: false, error: "Foto tidak ditemukan." };
  await db.storage.from(CONTENT_BUCKET).remove([data.storage_path as string]);

  refresh();
  return { success: true };
}
