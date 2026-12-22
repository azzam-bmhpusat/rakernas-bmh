"use server";

import { revalidatePath, updateTag } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAdminContext } from "@/lib/auth/admin-context";
import { EVENT_SETTINGS_CACHE_TAG, PANITIA_CACHE_TAG, eventSettingsTag, type EventSettings } from "@/lib/event-settings";
import { removeEventImages, stageEventImages } from "@/lib/event-image-upload";
import { eventImageUrls } from "@/lib/event-images";
import { eventSettingsFormSchema, eventSettingsToRow, type EventSettingsFieldErrors } from "@/lib/event-settings-validation";
import { tenantHomePath } from "@/lib/tenant";

export type SaveEventSettingsResult =
  | { success: true; settings: EventSettings }
  | { success: false; error: string; fieldErrors?: EventSettingsFieldErrors };

export async function saveEventSettings(input: unknown, images?: FormData): Promise<SaveEventSettingsResult> {
  try {
    const ctx = await getAdminContext({ allowAllScope: true });
    if (!ctx) return { success: false, error: "Sesi admin berakhir. Silakan masuk kembali." };

    const activeTenant = ctx.activeTenant ?? ctx.ownTenant;
    const hasImages = images?.has("logo") || images?.has("whatsapp");
    if (images && (images.get("tenantId") !== activeTenant.id || (ctx.isAllScope && hasImages))) {
      return { success: false, error: "Pilih satu tenant dan muat ulang pengaturan sebelum menyimpan." };
    }

    const parsed = eventSettingsFormSchema.safeParse(input);
    if (!parsed.success) {
      const fieldErrors: EventSettingsFieldErrors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as keyof EventSettingsFieldErrors;
        if (!fieldErrors[field]) fieldErrors[field] = issue.message;
      }
      return { success: false, error: "Periksa kembali kolom yang ditandai.", fieldErrors };
    }

    const db = createAdminClient();
    const staged = hasImages && images ? await stageEventImages(db, activeTenant, images) : null;
    if (staged?.error) return { success: false, error: staged.error };
    const fields = staged && images?.get("imagesOnly") === "1" ? {} : eventSettingsToRow(parsed.data);
    let query = db
      .from("event_settings")
      .update({ ...fields, ...staged?.changes })
      .eq("tenant_id", activeTenant.id);
    // Hindari menimpa file yang baru diganti admin lain selama proses unggah.
    for (const [column, id] of Object.entries(staged?.previous ?? {})) {
      query = id === null ? query.is(column, null) : query.eq(column, id);
    }
    const { data, error, status } = await query.select("id, tenant_id, logo_id, whatsapp_photo_id").single();
    if (error || !data) {
      // Jika respons terputus, perubahan mungkin sudah tersimpan. Jangan hapus file yang mungkin aktif.
      if (staged?.uploaded && status >= 400 && status < 500) await removeEventImages(db, staged.uploaded);
      return {
        success: false,
        error: "Pengaturan gagal disimpan. Muat ulang untuk melihat data terbaru, lalu coba lagi.",
      };
    }
    if (staged?.replaced) await removeEventImages(db, staged.replaced);

    updateTag(eventSettingsTag(activeTenant.id));
    if (activeTenant.isPusat) {
      updateTag(EVENT_SETTINGS_CACHE_TAG);
      revalidatePath("/");
    } else {
      updateTag(PANITIA_CACHE_TAG);
      revalidatePath(tenantHomePath(activeTenant.slug));
    }
    revalidatePath("/pengaturan");
    revalidatePath("/absen");
    return { success: true, settings: { ...parsed.data, ...eventImageUrls(data) } };
  } catch {
    return { success: false, error: "Pengaturan gagal disimpan. Silakan coba lagi." };
  }
}
