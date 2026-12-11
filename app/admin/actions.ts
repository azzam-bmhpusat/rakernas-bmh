"use server";

import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkAdmin } from "@/lib/auth/admin";
import { assertTenantAccess, getAdminContext } from "@/lib/auth/admin-context";
import { ADMIN_TENANT_COOKIE, normalizeTenantSlug } from "@/lib/tenant";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { DELETE_ALL_CONFIRM_PHRASE } from "@/lib/attendance-export";

export interface ActionResult<T = unknown> {
  success: boolean;
  message?: string;
  data?: T;
  error?: string;
}

const DENIED_ADMIN: ActionResult = {
  success: false,
  error: "Akses ditolak. Anda harus login sebagai admin.",
};

/**
 * Autentikasi login admin panitia dengan Supabase Auth
 */
export async function loginAdmin(
  prevState: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  const email = formData.get("email")?.toString().trim();
  const password = formData.get("password")?.toString();

  if (!email || !password) {
    return {
      success: false,
      error: "Email dan kata sandi wajib diisi.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return {
      success: false,
      error: "Email atau kata sandi tidak sesuai. Silakan periksa kembali.",
    };
  }

  // Akun valid tetapi bukan admin atau daerahnya nonaktif: akhiri sesi dan tolak.
  const { isAdmin } = await checkAdmin(supabase);
  if (!isAdmin) {
    await supabase.auth.signOut();
    return {
      success: false,
      error: "Akun ini tidak memiliki akses admin.",
    };
  }

  // Bersihkan cookie switcher dari sesi sebelumnya.
  const cookieStore = await cookies();
  cookieStore.delete(ADMIN_TENANT_COOKIE);

  return { success: true };
}

/**
 * Keluar dari sesi admin dan redirect ke halaman login
 */
export async function logoutAdmin(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const cookieStore = await cookies();
  cookieStore.delete(ADMIN_TENANT_COOKIE);
  redirect("/admin/login");
}

function revalidateAttendanceViews(tenantSlug?: string) {
  revalidatePath("/rekap-kehadiran");
  revalidatePath("/dashboard");
  revalidatePath("/kelola-sesi-acara");
  revalidatePath("/scan-absen");
  revalidatePath("/display");
  revalidatePath("/display-absen");
  revalidatePath("/absen");
  revalidatePath("/admin");
  if (tenantSlug && tenantSlug !== "pusat") {
    revalidatePath(`/${tenantSlug}/display`);
    revalidatePath(`/${tenantSlug}/display-absen`);
  }
}

/**
 * Menghapus catatan absensi (FR-18), terisolasi per tenant.
 */
export async function deleteAttendanceAction(
  attendanceId: string
): Promise<ActionResult> {
  const ctx = await getAdminContext({ allowAllScope: true });
  if (!ctx) return DENIED_ADMIN;

  try {
    const admin = createAdminClient();
    const { data: row, error: fetchError } = await admin
      .from("attendances")
      .select("id, tenant_id")
      .eq("id", attendanceId)
      .maybeSingle();

    if (fetchError) {
      return { success: false, error: "Gagal memeriksa catatan kehadiran: " + fetchError.message };
    }
    if (!row) {
      return { success: false, error: "Catatan kehadiran tidak ditemukan." };
    }
    if (!assertTenantAccess(ctx, row.tenant_id as string)) {
      return { success: false, error: "Akses ditolak. Data kehadiran milik wilayah lain." };
    }

    const { error } = await admin
      .from("attendances")
      .delete()
      .eq("id", attendanceId)
      .eq("tenant_id", row.tenant_id as string);

    if (error) {
      return {
        success: false,
        error: "Gagal menghapus catatan kehadiran: " + error.message,
      };
    }

    revalidateAttendanceViews(ctx.activeTenant?.slug);
    return { success: true };
  } catch (err) {
    console.error("Error deleteAttendanceAction:", err);
    return { success: false, error: "Gagal menghapus catatan kehadiran." };
  }
}

/**
 * Mengubah status buka / tutup (aktif / nonaktif) sesi presensi.
 */
export async function toggleSessionStatusAction(
  sessionId: number,
  isActive: boolean
): Promise<ActionResult<{ id: number; is_active: boolean }>> {
  const ctx = await getAdminContext({ allowAllScope: true });
  if (!ctx) return { success: false, error: DENIED_ADMIN.error };

  try {
    const admin = createAdminClient();
    const { data: sess, error: fetchErr } = await admin
      .from("sessions")
      .select("id, tenant_id")
      .eq("id", sessionId)
      .maybeSingle();

    if (fetchErr) {
      return { success: false, error: "Gagal memeriksa sesi: " + fetchErr.message };
    }
    if (!sess) {
      return { success: false, error: "Sesi tidak ditemukan." };
    }
    if (!assertTenantAccess(ctx, sess.tenant_id as string)) {
      return { success: false, error: "Akses ditolak. Sesi ini milik wilayah lain." };
    }

    const { error } = await admin
      .from("sessions")
      .update({ is_active: isActive })
      .eq("id", sessionId)
      .eq("tenant_id", sess.tenant_id as string);

    if (error) {
      return {
        success: false,
        error: "Gagal memperbarui status sesi: " + error.message,
      };
    }

    revalidateAttendanceViews(ctx.activeTenant?.slug);
    return {
      success: true,
      message: `Sesi berhasil ${isActive ? "dibuka" : "ditutup"}.`,
      data: { id: sessionId, is_active: isActive },
    };
  } catch (err) {
    console.error("Error toggleSessionStatusAction:", err);
    return { success: false, error: "Gagal memperbarui status sesi." };
  }
}

// ─────────────────────────────────────────────────────────────────────
// CRUD Sesi Rapat (fleksibel per daerah)
// ─────────────────────────────────────────────────────────────────────

const sessionPayloadSchema = z.object({
  nama: z.string().trim().min(2, "Nama sesi minimal 2 karakter.").max(120, "Nama sesi maksimal 120 karakter."),
  hari: z.coerce.number().int().min(1, "Hari minimal 1.").max(30, "Hari maksimal 30."),
  tanggal: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null))
    .refine((v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v), "Format tanggal harus YYYY-MM-DD."),
  is_active: z.boolean().default(true),
});

export type SessionFormInput = z.input<typeof sessionPayloadSchema>;

export async function createSessionAction(
  input: SessionFormInput
): Promise<ActionResult<{ id: number; slug: string; nama: string; hari: number; tanggal: string | null; is_active: boolean }>> {
  const ctx = await getAdminContext({ allowAllScope: true });
  if (!ctx) return { success: false, error: DENIED_ADMIN.error };
  if (ctx.isAllScope) {
    return { success: false, error: "Pilih satu wilayah terlebih dahulu sebelum menambah sesi." };
  }

  const parsed = sessionPayloadSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Data sesi tidak valid." };
  }

  const targetTenant = ctx.activeTenant ?? ctx.ownTenant;
  const baseSlug = normalizeTenantSlug(`h${parsed.data.hari}-${parsed.data.nama}`).slice(0, 48) || `sesi-h${parsed.data.hari}`;
  const slug = `${baseSlug}-${randomUUID().slice(0, 6)}`;

  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("sessions")
      .insert({
        tenant_id: targetTenant.id,
        slug,
        nama: parsed.data.nama,
        hari: parsed.data.hari,
        tanggal: parsed.data.tanggal,
        is_active: parsed.data.is_active,
      })
      .select("id, slug, nama, hari, tanggal, is_active")
      .single();

    if (error || !data) {
      return { success: false, error: "Gagal menambahkan sesi: " + (error?.message ?? "error") };
    }

    revalidateAttendanceViews(targetTenant.slug);
    return {
      success: true,
      message: `Sesi "${data.nama}" berhasil ditambahkan.`,
      data: {
        id: data.id as number,
        slug: data.slug as string,
        nama: data.nama as string,
        hari: (data.hari as number) ?? 1,
        tanggal: (data.tanggal as string | null) ?? null,
        is_active: data.is_active !== false,
      },
    };
  } catch (err) {
    console.error("Error createSessionAction:", err);
    return { success: false, error: "Gagal menambahkan sesi." };
  }
}

export async function updateSessionAction(
  sessionId: number,
  input: SessionFormInput
): Promise<ActionResult<{ id: number; slug: string; nama: string; hari: number; tanggal: string | null; is_active: boolean }>> {
  const ctx = await getAdminContext({ allowAllScope: true });
  if (!ctx) return { success: false, error: DENIED_ADMIN.error };

  const idParsed = sessionIdSchema.safeParse(sessionId);
  if (!idParsed.success) return { success: false, error: "Sesi tidak valid." };

  const parsed = sessionPayloadSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Data sesi tidak valid." };
  }

  try {
    const admin = createAdminClient();
    const { data: existing, error: findErr } = await admin
      .from("sessions")
      .select("id, tenant_id")
      .eq("id", idParsed.data)
      .maybeSingle();

    if (findErr) return { success: false, error: "Gagal membaca sesi: " + findErr.message };
    if (!existing) return { success: false, error: "Sesi tidak ditemukan." };
    if (!assertTenantAccess(ctx, existing.tenant_id as string)) {
      return { success: false, error: "Akses ditolak. Sesi ini milik wilayah lain." };
    }

    const { data, error } = await admin
      .from("sessions")
      .update({
        nama: parsed.data.nama,
        hari: parsed.data.hari,
        tanggal: parsed.data.tanggal,
        is_active: parsed.data.is_active,
      })
      .eq("id", idParsed.data)
      .eq("tenant_id", existing.tenant_id as string)
      .select("id, slug, nama, hari, tanggal, is_active")
      .single();

    if (error || !data) {
      return { success: false, error: "Gagal memperbarui sesi." };
    }

    revalidateAttendanceViews(ctx.activeTenant?.slug);
    return {
      success: true,
      message: `Sesi "${data.nama}" diperbarui.`,
      data: {
        id: data.id as number,
        slug: data.slug as string,
        nama: data.nama as string,
        hari: (data.hari as number) ?? 1,
        tanggal: (data.tanggal as string | null) ?? null,
        is_active: data.is_active !== false,
      },
    };
  } catch (err) {
    console.error("Error updateSessionAction:", err);
    return { success: false, error: "Gagal memperbarui sesi." };
  }
}

export async function deleteSessionAction(sessionId: number): Promise<ActionResult> {
  const ctx = await getAdminContext({ allowAllScope: true });
  if (!ctx) return DENIED_ADMIN;

  const idParsed = sessionIdSchema.safeParse(sessionId);
  if (!idParsed.success) return { success: false, error: "Sesi tidak valid." };

  try {
    const admin = createAdminClient();
    const { data: existing, error: findErr } = await admin
      .from("sessions")
      .select("id, nama, tenant_id")
      .eq("id", idParsed.data)
      .maybeSingle();

    if (findErr) return { success: false, error: "Gagal membaca sesi: " + findErr.message };
    if (!existing) return { success: false, error: "Sesi tidak ditemukan." };
    if (!assertTenantAccess(ctx, existing.tenant_id as string)) {
      return { success: false, error: "Akses ditolak. Sesi ini milik wilayah lain." };
    }

    const { error: delAttErr } = await admin
      .from("attendances")
      .delete()
      .eq("session_id", idParsed.data)
      .eq("tenant_id", existing.tenant_id as string);
    if (delAttErr) {
      return { success: false, error: "Gagal menghapus catatan absensi sesi: " + delAttErr.message };
    }

    const { error } = await admin
      .from("sessions")
      .delete()
      .eq("id", idParsed.data)
      .eq("tenant_id", existing.tenant_id as string);
    if (error) {
      return { success: false, error: "Gagal menghapus sesi: " + error.message };
    }

    revalidateAttendanceViews(ctx.activeTenant?.slug);
    return { success: true, message: `Sesi "${existing.nama}" dihapus.` };
  } catch (err) {
    console.error("Error deleteSessionAction:", err);
    return { success: false, error: "Gagal menghapus sesi." };
  }
}

export async function seedDefaultSessionsAction(): Promise<ActionResult> {
  const ctx = await getAdminContext({ allowAllScope: true });
  if (!ctx) return DENIED_ADMIN;
  if (ctx.isAllScope) {
    return { success: false, error: "Pilih satu wilayah terlebih dahulu." };
  }

  const targetTenant = ctx.activeTenant ?? ctx.ownTenant;
  const admin = createAdminClient();
  const { count } = await admin
    .from("sessions")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", targetTenant.id);

  if ((count ?? 0) > 0) {
    return { success: false, error: "Wilayah ini sudah memiliki sesi rapat." };
  }

  const template = [
    { slug: "hari-1-pagi", nama: "Absen Masuk Pagi", hari: 1, is_active: true },
    { slug: "hari-1-isoma", nama: "Masuk Setelah Isoma", hari: 1, is_active: false },
    { slug: "hari-1-malam", nama: "Masuk Setelah Makan Malam", hari: 1, is_active: false },
    { slug: "hari-2-pagi", nama: "Absen Masuk Pagi", hari: 2, is_active: false },
    { slug: "hari-2-isoma", nama: "Masuk Setelah Isoma", hari: 2, is_active: false },
    { slug: "hari-2-malam", nama: "Masuk Setelah Makan Malam", hari: 2, is_active: false },
    { slug: "hari-3-pagi", nama: "Absen Masuk Pagi", hari: 3, is_active: false },
    { slug: "hari-3-isoma", nama: "Masuk Setelah Isoma", hari: 3, is_active: false },
    { slug: "hari-3-malam", nama: "Masuk Setelah Makan Malam", hari: 3, is_active: false },
  ].map((s) => ({ ...s, tenant_id: targetTenant.id }));

  const { error } = await admin.from("sessions").insert(template);
  if (error) {
    return { success: false, error: "Gagal membuat template sesi: " + error.message };
  }

  revalidateAttendanceViews(targetTenant.slug);
  return { success: true, message: "Template 9 sesi (3 hari) berhasil dibuat." };
}

// ─────────────────────────────────────────────────────────────────────
// Hapus massal data kehadiran (menubar rekap kehadiran)
// ─────────────────────────────────────────────────────────────────────

const sessionIdSchema = z.coerce.number().int().positive().max(2147483647);

export interface AttendanceCountResult {
  total: number;
  perSession: { session_id: number; count: number }[];
}

/**
 * Menghitung jumlah baris kehadiran (akurat dari server) untuk dialog konfirmasi hapus.
 */
export async function countAttendancesAction(
  target: number | "all"
): Promise<ActionResult<AttendanceCountResult>> {
  const ctx = await getAdminContext({ allowAllScope: true });
  if (!ctx) return { success: false, error: DENIED_ADMIN.error };

  const targetTenantId = ctx.activeTenantId;
  try {
    const admin = createAdminClient();
    let sessionIds: number[];
    if (target === "all") {
      let query = admin.from("sessions").select("id").order("id");
      if (targetTenantId) query = query.eq("tenant_id", targetTenantId);
      const { data, error } = await query;
      if (error) throw error;
      sessionIds = (data ?? []).map((s) => s.id as number);
    } else {
      const parsed = sessionIdSchema.safeParse(target);
      if (!parsed.success) return { success: false, error: "Sesi tidak valid." };
      const { data: sess } = await admin
        .from("sessions")
        .select("id, tenant_id")
        .eq("id", parsed.data)
        .maybeSingle();
      if (!sess) return { success: false, error: "Sesi tidak ditemukan." };
      if (!assertTenantAccess(ctx, sess.tenant_id as string)) {
        return { success: false, error: "Akses ditolak. Sesi milik wilayah lain." };
      }
      sessionIds = [parsed.data];
    }

    const perSession = await Promise.all(
      sessionIds.map(async (session_id) => {
        let countQuery = admin
          .from("attendances")
          .select("id", { count: "exact", head: true })
          .eq("session_id", session_id);
        if (targetTenantId) countQuery = countQuery.eq("tenant_id", targetTenantId);
        const { count, error } = await countQuery;
        if (error) throw error;
        return { session_id, count: count ?? 0 };
      })
    );

    return {
      success: true,
      data: { total: perSession.reduce((n, s) => n + s.count, 0), perSession },
    };
  } catch (err) {
    console.error("Error countAttendancesAction:", err);
    return { success: false, error: "Gagal menghitung data kehadiran." };
  }
}

/**
 * Menghapus SEMUA catatan kehadiran pada satu sesi (terisolasi per tenant).
 */
export async function deleteSessionAttendancesAction(
  sessionId: number
): Promise<ActionResult<{ deletedCount: number }>> {
  const ctx = await getAdminContext({ allowAllScope: true });
  if (!ctx) return { success: false, error: DENIED_ADMIN.error };

  const parsed = sessionIdSchema.safeParse(sessionId);
  if (!parsed.success) return { success: false, error: "Sesi tidak valid." };

  try {
    const admin = createAdminClient();
    const { data: session, error: sessionError } = await admin
      .from("sessions")
      .select("id, tenant_id")
      .eq("id", parsed.data)
      .maybeSingle();
    if (sessionError) throw sessionError;
    if (!session) return { success: false, error: "Sesi tidak ditemukan." };
    if (!assertTenantAccess(ctx, session.tenant_id as string)) {
      return { success: false, error: "Akses ditolak. Sesi milik wilayah lain." };
    }

    const { count, error } = await admin
      .from("attendances")
      .delete({ count: "exact" })
      .eq("session_id", parsed.data)
      .eq("tenant_id", session.tenant_id as string);

    if (error) {
      return { success: false, error: "Gagal menghapus data kehadiran sesi: " + error.message };
    }

    revalidateAttendanceViews(ctx.activeTenant?.slug);
    return { success: true, data: { deletedCount: count ?? 0 } };
  } catch (err) {
    console.error("Error deleteSessionAttendancesAction:", err);
    return { success: false, error: "Gagal menghapus data kehadiran sesi." };
  }
}

/**
 * Menghapus SEMUA catatan kehadiran di tenant aktif. Wajib frasa konfirmasi.
 * Dilarang berjalan pada mode "Semua Daerah" agar tidak menghapus data lintas wilayah sekaligus.
 */
export async function deleteAllAttendancesAction(
  confirmText: string
): Promise<ActionResult<{ deletedCount: number }>> {
  const ctx = await getAdminContext({ allowAllScope: true });
  if (!ctx) return { success: false, error: DENIED_ADMIN.error };
  if (ctx.isAllScope || !ctx.activeTenantId) {
    return {
      success: false,
      error: "Pilih satu wilayah spesifik terlebih dahulu sebelum menghapus semua kehadiran.",
    };
  }

  if (typeof confirmText !== "string" || confirmText.trim() !== DELETE_ALL_CONFIRM_PHRASE) {
    return {
      success: false,
      error: `Ketik "${DELETE_ALL_CONFIRM_PHRASE}" untuk mengonfirmasi penghapusan.`,
    };
  }

  try {
    const admin = createAdminClient();
    const { count, error } = await admin
      .from("attendances")
      .delete({ count: "exact" })
      .eq("tenant_id", ctx.activeTenantId);

    if (error) {
      return { success: false, error: "Gagal menghapus semua data kehadiran: " + error.message };
    }

    revalidateAttendanceViews(ctx.activeTenant?.slug);
    return { success: true, data: { deletedCount: count ?? 0 } };
  } catch (err) {
    console.error("Error deleteAllAttendancesAction:", err);
    return { success: false, error: "Gagal menghapus semua data kehadiran." };
  }
}
