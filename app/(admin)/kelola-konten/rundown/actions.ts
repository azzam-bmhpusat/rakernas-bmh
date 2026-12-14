"use server";

import { revalidatePath, updateTag } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAdminContext } from "@/lib/auth/admin-context";
import { nextUrutan } from "@/lib/content/next-urutan";
import { tenantHomePath } from "@/lib/tenant";
import {
  CONTENT_TAGS,
  contentTag,
  fieldErrorsOf,
  idSchema,
  rundownDaySchema,
  rundownItemSchema,
  type ContentResult,
} from "@/lib/content/schema";

const DENIED: ContentResult = {
  success: false,
  error: "Sesi admin berakhir. Silakan login ulang sebagai admin.",
};

function refreshRundown(tenantId: string, slug: string, isPusat: boolean) {
  updateTag(contentTag("rundown", tenantId));
  if (isPusat) updateTag(CONTENT_TAGS.rundown);
  revalidatePath("/kelola-konten/rundown");
  revalidatePath(tenantHomePath(slug));
}

export async function saveRundownDayAction(input: unknown): Promise<ContentResult> {
  const ctx = await getAdminContext();
  if (!ctx) return DENIED;
  const activeTenant = ctx.activeTenant ?? ctx.ownTenant;

  const parsed = rundownDaySchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: "Periksa kembali isian hari rundown.",
      fieldErrors: fieldErrorsOf(parsed.error.issues),
    };
  }

  const { id, dayNumber, label, tanggal } = parsed.data;
  const db = createAdminClient();
  const payload = {
    day_number: dayNumber,
    label,
    tanggal,
  };

  const { error } = id
    ? await db
        .from("rundown_days")
        .update(payload)
        .eq("id", id)
        .eq("tenant_id", activeTenant.id)
    : await db
        .from("rundown_days")
        .insert({
          ...payload,
          tenant_id: activeTenant.id,
          urutan: await nextUrutan(db, "rundown_days", activeTenant.id),
        });

  if (error) {
    if (error.code === "23505") {
      return {
        success: false,
        error: `Hari ke-${dayNumber} sudah ada pada wilayah ini.`,
        fieldErrors: { dayNumber: `Hari ke-${dayNumber} sudah ada.` },
      };
    }
    console.error("saveRundownDayAction gagal:", error.code, error.message);
    return { success: false, error: "Gagal menyimpan hari rundown. Coba lagi." };
  }

  refreshRundown(activeTenant.id, activeTenant.slug, activeTenant.isPusat);
  return { success: true };
}

export async function deleteRundownDayAction(rawId: unknown): Promise<ContentResult> {
  const ctx = await getAdminContext();
  if (!ctx) return DENIED;
  const activeTenant = ctx.activeTenant ?? ctx.ownTenant;

  const id = idSchema.safeParse(rawId);
  if (!id.success) return { success: false, error: "ID hari tidak valid." };

  const db = createAdminClient();
  const { data, error } = await db
    .from("rundown_days")
    .delete()
    .eq("id", id.data)
    .eq("tenant_id", activeTenant.id)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("deleteRundownDayAction gagal:", error.code, error.message);
    return { success: false, error: "Gagal menghapus hari rundown." };
  }
  if (!data) return { success: false, error: "Hari rundown tidak ditemukan di wilayah ini." };

  refreshRundown(activeTenant.id, activeTenant.slug, activeTenant.isPusat);
  return { success: true };
}

export async function saveRundownItemAction(input: unknown): Promise<ContentResult> {
  const ctx = await getAdminContext();
  if (!ctx) return DENIED;
  const activeTenant = ctx.activeTenant ?? ctx.ownTenant;

  const parsed = rundownItemSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: "Periksa kembali isian agenda rundown.",
      fieldErrors: fieldErrorsOf(parsed.error.issues),
    };
  }

  const { id, dayId, waktu, judul, section, note, details, pic, isCore } = parsed.data;
  const db = createAdminClient();

  const { data: dayRow } = await db
    .from("rundown_days")
    .select("id")
    .eq("id", dayId)
    .eq("tenant_id", activeTenant.id)
    .maybeSingle();
  if (!dayRow) {
    return { success: false, error: "Hari rundown tidak ditemukan di wilayah ini." };
  }

  const payload = {
    day_id: dayId,
    waktu,
    judul,
    section,
    note,
    details,
    pic,
    is_core: isCore,
  };

  const { error } = id
    ? await db
        .from("rundown_items")
        .update(payload)
        .eq("id", id)
        .eq("tenant_id", activeTenant.id)
    : await db
        .from("rundown_items")
        .insert({
          ...payload,
          tenant_id: activeTenant.id,
          urutan: await nextUrutan(db, "rundown_items", activeTenant.id, { day_id: dayId }),
        });

  if (error) {
    console.error("saveRundownItemAction gagal:", error.code, error.message);
    return { success: false, error: "Gagal menyimpan agenda rundown. Coba lagi." };
  }

  refreshRundown(activeTenant.id, activeTenant.slug, activeTenant.isPusat);
  return { success: true };
}

export async function deleteRundownItemAction(rawId: unknown): Promise<ContentResult> {
  const ctx = await getAdminContext();
  if (!ctx) return DENIED;
  const activeTenant = ctx.activeTenant ?? ctx.ownTenant;

  const id = idSchema.safeParse(rawId);
  if (!id.success) return { success: false, error: "ID agenda tidak valid." };

  const db = createAdminClient();
  const { data, error } = await db
    .from("rundown_items")
    .delete()
    .eq("id", id.data)
    .eq("tenant_id", activeTenant.id)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("deleteRundownItemAction gagal:", error.code, error.message);
    return { success: false, error: "Gagal menghapus agenda rundown." };
  }
  if (!data) return { success: false, error: "Agenda rundown tidak ditemukan di wilayah ini." };

  refreshRundown(activeTenant.id, activeTenant.slug, activeTenant.isPusat);
  return { success: true };
}
