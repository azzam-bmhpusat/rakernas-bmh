"use server";

import { revalidatePath, updateTag } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAdminContext } from "@/lib/auth/admin-context";
import { EVENT_SETTINGS_CACHE_TAG, eventSettingsTag, type EventSettings } from "@/lib/event-settings";
import { eventSettingsFormSchema, eventSettingsToRow, type EventSettingsFieldErrors } from "@/lib/event-settings-validation";
import { tenantHomePath } from "@/lib/tenant";

export type SaveEventSettingsResult =
  | { success: true; settings: EventSettings }
  | { success: false; error: string; fieldErrors?: EventSettingsFieldErrors };

export async function saveEventSettings(input: unknown): Promise<SaveEventSettingsResult> {
  try {
    const ctx = await getAdminContext();
    if (!ctx) return { success: false, error: "Sesi admin berakhir. Silakan masuk kembali." };

    const activeTenant = ctx.activeTenant ?? ctx.ownTenant;

    const parsed = eventSettingsFormSchema.safeParse(input);
    if (!parsed.success) {
      const fieldErrors: EventSettingsFieldErrors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as keyof EventSettingsFieldErrors;
        if (!fieldErrors[field]) fieldErrors[field] = issue.message;
      }
      return { success: false, error: "Periksa kembali kolom yang ditandai.", fieldErrors };
    }

    const { data, error } = await createAdminClient()
      .from("event_settings")
      .update(eventSettingsToRow(parsed.data))
      .eq("tenant_id", activeTenant.id)
      .select("id")
      .single();
    if (error || !data) {
      return {
        success: false,
        error: "Pengaturan gagal disimpan. Periksa koneksi dan pastikan migrasi pengaturan sudah diterapkan.",
      };
    }

    updateTag(eventSettingsTag(activeTenant.id));
    if (activeTenant.isPusat) {
      updateTag(EVENT_SETTINGS_CACHE_TAG);
      revalidatePath("/");
    } else {
      revalidatePath(tenantHomePath(activeTenant.slug));
    }
    revalidatePath("/pengaturan");
    revalidatePath("/absen");
    return { success: true, settings: parsed.data };
  } catch {
    return { success: false, error: "Pengaturan gagal disimpan. Silakan coba lagi." };
  }
}
