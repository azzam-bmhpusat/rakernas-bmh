"use server";

import { DEFAULT_EVENT_SETTINGS } from "@/lib/event-settings";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAdminContext, requireSuperAdmin } from "@/lib/auth/admin-context";
import {
  ADMIN_TENANT_COOKIE,
  ALL_TENANTS_SCOPE,
  createTenantSchema,
  isReservedTenantSlug,
  PUSAT_SLUG,
  updateTenantSchema,
  type CreateTenantInput,
  type UpdateTenantInput,
} from "@/lib/tenant";
import { userIdSchema } from "@/lib/user-schema";

export interface TenantActionResult {
  success: boolean;
  message?: string;
  error?: string;
  slug?: string;
}

const DENIED: TenantActionResult = {
  success: false,
  error: "Akses ditolak. Hanya Super Admin Pusat yang dapat mengelola daerah.",
};

function firstIssue(error: { issues: { message: string }[] }): string {
  return error.issues[0]?.message ?? "Data daerah tidak valid.";
}

function revalidateTenantViews(slug?: string) {
  revalidatePath("/", "layout");
  revalidatePath("/kelola-daerah");
  revalidatePath("/monitoring-daerah");
  revalidatePath("/dashboard");
  revalidatePath("/manajemen-user");
  revalidatePath("/rekap-kehadiran");
  revalidatePath("/kelola-sesi-acara");
  if (slug && slug !== PUSAT_SLUG) {
    revalidatePath(`/${slug}`);
  }
}

/** Mengubah workspace aktif admin (Super Admin Pusat: "pusat", "all", atau slug daerah; Admin multi-daerah: antar daerah yang dikelola). */
export async function switchAdminTenantAction(scope: string): Promise<TenantActionResult> {
  const ctx = await getAdminContext({ allowAllScope: true });
  if (!ctx) return { success: false, error: "Akses ditolak." };

  const normalized = scope.trim().toLowerCase();
  if (normalized === ALL_TENANTS_SCOPE) {
    if (!ctx.isSuperAdmin) {
      return {
        success: false,
        error: "Hanya Super Admin Pusat yang dapat memilih Semua Daerah.",
      };
    }
  } else {
    const exists = ctx.allTenants.some((t) => t.slug === normalized);
    if (!exists) {
      return {
        success: false,
        error: "Daerah tidak ditemukan atau tidak dapat diakses.",
      };
    }
  }

  const cookieStore = await cookies();
  cookieStore.set(ADMIN_TENANT_COOKIE, normalized, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });

  revalidatePath("/", "layout");
  return { success: true, slug: normalized };
}

/** Menambah daerah baru + baris default event_settings. */
export async function createTenantAction(input: CreateTenantInput): Promise<TenantActionResult> {
  const ctx = await requireSuperAdmin();
  if (!ctx) return DENIED;

  const parsed = createTenantSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: firstIssue(parsed.error) };
  const { nama, slug, kota } = parsed.data;

  const db = createAdminClient();
  const { data: created, error } = await db
    .from("tenants")
    .insert({ nama, slug, kota, is_pusat: false, is_active: true })
    .select("id, slug, nama, kota")
    .single();

  if (error || !created) {
    if (error?.code === "23505") {
      return { success: false, error: `Slug "${slug}" sudah digunakan daerah lain.` };
    }
    return { success: false, error: "Gagal menambah daerah. Coba lagi." };
  }

  // WhatsApp panitia awal diambil dari pengaturan BMH Pusat; admin daerah menggantinya di Pengaturan Website.
  const pusatTenant = ctx.allTenants.find((t) => t.isPusat);
  const { data: pusatSettings } = pusatTenant
    ? await db.from("event_settings").select("footer_url").eq("tenant_id", pusatTenant.id).maybeSingle()
    : { data: null };

  // Buat pengaturan acara default untuk daerah baru agar halaman publik & pengaturan siap dipakai.
  const { error: settingsError } = await db.from("event_settings").insert({
    tenant_id: created.id,
    event_name: `Rapat Kerja ${created.nama}`,
    venue_name: created.kota?.trim() || `Kantor ${created.nama}`,
    venue_address: `Kantor Perwakilan ${created.nama}${created.kota ? `, ${created.kota}` : ""}`,
    maps_url: "https://maps.google.com",
    latitude: -6.2088,
    longitude: 106.8456,
    starts_at: "2027-02-01T08:00:00+07:00",
    end_date: "2027-02-01",
    ends_at: null,
    footer_url: pusatSettings?.footer_url ?? DEFAULT_EVENT_SETTINGS.footerUrl,
  });

  if (settingsError) {
    console.error("Gagal membuat event_settings default daerah:", settingsError.message);
  }

  revalidateTenantViews(created.slug);
  return { success: true, message: `Daerah ${created.nama} (/${created.slug}) berhasil ditambahkan.`, slug: created.slug };
}

/** Mengubah nama, slug, atau kota daerah. */
export async function updateTenantAction(id: string, input: UpdateTenantInput): Promise<TenantActionResult> {
  const ctx = await requireSuperAdmin();
  if (!ctx) return DENIED;

  const idParsed = userIdSchema.safeParse(id);
  if (!idParsed.success) return { success: false, error: "ID daerah tidak valid." };

  const parsed = updateTenantSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: firstIssue(parsed.error) };

  const existing = ctx.allTenants.find((t) => t.id === idParsed.data);
  if (!existing) return { success: false, error: "Daerah tidak ditemukan." };

  const { nama, slug, kota } = parsed.data;
  if (existing.isPusat && slug !== PUSAT_SLUG) {
    return { success: false, error: "Slug BMH Pusat tidak dapat diubah." };
  }
  if (!existing.isPusat && isReservedTenantSlug(slug)) {
    return { success: false, error: "Slug tersebut dicadangkan oleh sistem. Gunakan nama lain." };
  }

  const db = createAdminClient();
  const { error } = await db
    .from("tenants")
    .update({ nama, slug, kota })
    .eq("id", idParsed.data);

  if (error) {
    if (error.code === "23505") {
      return { success: false, error: `Slug "${slug}" sudah digunakan daerah lain.` };
    }
    return { success: false, error: "Gagal memperbarui data daerah." };
  }

  // Jika workspace aktif sedang memakai slug lama, ikut perbarui cookie agar tidak mental ke Pusat.
  const cookieStore = await cookies();
  if (cookieStore.get(ADMIN_TENANT_COOKIE)?.value === existing.slug && existing.slug !== slug) {
    cookieStore.set(ADMIN_TENANT_COOKIE, slug, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
  }

  revalidateTenantViews(existing.slug);
  if (slug !== existing.slug) revalidateTenantViews(slug);
  return { success: true, message: `Data ${nama} diperbarui.`, slug };
}

/** Mengaktifkan / menonaktifkan daerah (BMH Pusat tidak bisa dinonaktifkan). */
export async function setTenantActiveAction(id: string, isActive: boolean): Promise<TenantActionResult> {
  const ctx = await requireSuperAdmin();
  if (!ctx) return DENIED;

  const idParsed = userIdSchema.safeParse(id);
  if (!idParsed.success) return { success: false, error: "ID daerah tidak valid." };

  const existing = ctx.allTenants.find((t) => t.id === idParsed.data);
  if (!existing) return { success: false, error: "Daerah tidak ditemukan." };
  if (existing.isPusat && !isActive) {
    return { success: false, error: "BMH Pusat tidak dapat dinonaktifkan." };
  }

  const { error } = await createAdminClient()
    .from("tenants")
    .update({ is_active: isActive })
    .eq("id", idParsed.data);

  if (error) return { success: false, error: "Gagal mengubah status daerah." };

  revalidateTenantViews(existing.slug);
  return {
    success: true,
    message: isActive ? `${existing.nama} diaktifkan kembali.` : `${existing.nama} dinonaktifkan.`,
  };
}

/** Menghapus daerah kosong (0 akun & 0 absensi). Daerah yang sudah punya data harus dinonaktifkan saja. */
export async function deleteTenantAction(id: string): Promise<TenantActionResult> {
  const ctx = await requireSuperAdmin();
  if (!ctx) return DENIED;

  const idParsed = userIdSchema.safeParse(id);
  if (!idParsed.success) return { success: false, error: "ID daerah tidak valid." };

  const existing = ctx.allTenants.find((t) => t.id === idParsed.data);
  if (!existing) return { success: false, error: "Daerah tidak ditemukan." };
  if (existing.isPusat) return { success: false, error: "BMH Pusat tidak dapat dihapus." };

  const db = createAdminClient();
  const [profilesRes, membershipsRes, attendancesRes, sessionsRes] = await Promise.all([
    db.from("profiles").select("id", { count: "exact", head: true }).eq("tenant_id", idParsed.data),
    db.from("user_tenant_memberships").select("user_id", { count: "exact", head: true }).eq("tenant_id", idParsed.data),
    db.from("attendances").select("id", { count: "exact", head: true }).eq("tenant_id", idParsed.data),
    db.from("sessions").select("id", { count: "exact", head: true }).eq("tenant_id", idParsed.data),
  ]);

  const accountCount = Math.max(profilesRes.count ?? 0, membershipsRes.count ?? 0);
  const totalData = accountCount + (attendancesRes.count ?? 0) + (sessionsRes.count ?? 0);
  if (totalData > 0) {
    return {
      success: false,
      error: `${existing.nama} sudah memiliki data (${accountCount} akun, ${sessionsRes.count ?? 0} sesi, ${attendancesRes.count ?? 0} absensi). Nonaktifkan saja agar histori tetap aman.`,
    };
  }

  // Bersihkan event_settings & hotel_contact bawaan sebelum menghapus tenant.
  await db.from("event_settings").delete().eq("tenant_id", idParsed.data);
  const { error } = await db.from("tenants").delete().eq("id", idParsed.data);
  if (error) return { success: false, error: "Gagal menghapus daerah. Pastikan belum ada konten terkait." };

  const cookieStore = await cookies();
  if (cookieStore.get(ADMIN_TENANT_COOKIE)?.value === existing.slug) {
    cookieStore.set(ADMIN_TENANT_COOKIE, PUSAT_SLUG, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
  }

  revalidateTenantViews(existing.slug);
  return { success: true, message: `${existing.nama} dihapus.` };
}
