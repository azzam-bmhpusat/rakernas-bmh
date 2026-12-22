"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { assertTenantAccess, getAdminContext, type AdminContext } from "@/lib/auth/admin-context";
import type { TenantInfo } from "@/lib/tenant";
import { isBanned } from "@/lib/user-row";
import { resolveInitialPassword, regionalPasswordMetadata, RAKERWIL_PASSWORD, usesRakerwilDefault } from "@/lib/participant-account";
import { IMPORT_MAX_BYTES, parseUserImportWorkbook } from "@/lib/user-import";
import { adminProfileSchema, type AdminProfileInput } from "@/lib/profile-contact";
import {
  createUserSchema,
  updateUserSchema,
  userIdSchema,
  type CreateUserInput,
  type UpdateUserInput,
  isRoleAllowedForTenant,
  toUserRole,
  ROLE_LABEL,
  type UserRole,
} from "@/lib/user-schema";

export interface UserActionResult {
  success: boolean;
  message?: string;
  error?: string;
}

const DENIED: UserActionResult = {
  success: false,
  error: "Akses ditolak. Anda harus login sebagai admin.",
};

const CROSS_TENANT_DENIED: UserActionResult = {
  success: false,
  error: "Akses ditolak. Anda hanya dapat mengelola pengguna di wilayah Anda sendiri.",
};

/** Masa blokir "permanen" untuk menonaktifkan akun (≈100 tahun). */
const BAN_FOREVER = "876000h";

type AdminDb = ReturnType<typeof createAdminClient>;

function firstIssue(error: { issues: { message: string }[] }): string {
  return error.issues[0]?.message ?? "Data tidak valid";
}

async function getProfileRoleAndTenant(
  db: AdminDb,
  id: string
): Promise<{ role: UserRole; tenantId: string | null }> {
  const { data } = await db.from("profiles").select("role, tenant_id").eq("id", id).maybeSingle();
  return {
    role: toUserRole(data?.role),
    tenantId: (data?.tenant_id as string | null | undefined) ?? null,
  };
}

/** Apakah masih ada admin LAIN yang aktif di tenant yang sama? Mencegah terkunci dari panel. */
async function hasOtherActiveAdmin(db: AdminDb, exceptId: string, tenantId: string): Promise<boolean> {
  const { data } = await db
    .from("profiles")
    .select("id")
    .eq("role", "admin")
    .eq("tenant_id", tenantId)
    .neq("id", exceptId);
  for (const row of data ?? []) {
    const { data: found } = await db.auth.admin.getUserById(row.id);
    if (found?.user && !isBanned(found.user.banned_until)) return true;
  }
  return false;
}

function mapAuthError(error: { code?: string; status?: number; message: string }): string {
  if (error.code === "email_exists" || error.code === "user_already_exists" || /already|registered/i.test(error.message)) {
    return "Email sudah terdaftar.";
  }
  if (error.code === "weak_password") return "Kata sandi terlalu lemah.";
  if (error.code === "user_not_found") return "Pengguna tidak ditemukan.";
  return "Operasi gagal. Coba lagi.";
}

const DUPLICATE_PARTICIPANT = "Peserta dengan nama dan perwakilan daerah ini sudah terdaftar.";

type ProfileFields = Partial<ReturnType<typeof adminProfileSchema.parse>>;

function parseProfile(
  profile: Partial<AdminProfileInput> | undefined
): { ok: true; data: ProfileFields | null } | { ok: false; error: string } {
  if (!profile || Object.keys(profile).length === 0) return { ok: true, data: null };
  const parsed = adminProfileSchema.partial().strict().safeParse(profile);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  return { ok: true, data: parsed.data };
}

function done(message: string): UserActionResult {
  revalidatePath("/manajemen-user");
  revalidatePath("/kelola-daerah");
  revalidatePath("/dashboard");
  return { success: true, message };
}

function resolveTargetTenant(ctx: AdminContext, requestedTenantId?: string): TenantInfo | null {
  if (!ctx.isSuperAdmin) return ctx.ownTenant;
  if (requestedTenantId) {
    return ctx.allTenants.find((t) => t.id === requestedTenantId) ?? null;
  }
  return ctx.activeTenant ?? ctx.ownTenant;
}

export async function createUserAction(
  input: CreateUserInput,
  profile?: Partial<AdminProfileInput>
): Promise<UserActionResult> {
  const ctx = await getAdminContext({ allowAllScope: true });
  if (!ctx) return DENIED;

  const targetTenant = resolveTargetTenant(ctx, input?.tenantId);
  if (!targetTenant) return { success: false, error: "Wilayah tujuan tidak ditemukan." };

  const res = await createOne(createAdminClient(), input, targetTenant, profile);
  return res.success ? done(res.message!) : res;
}

export interface ImportUsersResult {
  success: boolean;
  error?: string;
  created: number;
  failed: { row: number; email: string; error: string }[];
}

export async function importUsersAction(
  formData: FormData,
  requestedTenantId?: string
): Promise<ImportUsersResult> {
  const fail = (error: string): ImportUsersResult => ({ success: false, error, created: 0, failed: [] });
  const ctx = await getAdminContext({ allowAllScope: true });
  if (!ctx) return fail(DENIED.error!);

  const targetTenant = resolveTargetTenant(ctx, requestedTenantId || formData.get("tenantId")?.toString());
  if (!targetTenant) return fail("Wilayah tujuan tidak ditemukan.");

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return fail("Pilih file Excel terlebih dahulu.");
  if (!file.name.toLowerCase().endsWith(".xlsx")) return fail("File harus berformat .xlsx.");
  if (file.size > IMPORT_MAX_BYTES) return fail("Ukuran file maksimal 900 KB.");

  const parsed = await parseUserImportWorkbook(await file.arrayBuffer());
  if (!parsed.ok) return fail(parsed.error);

  const db = createAdminClient();
  const seen = new Set<string>();
  const failed: ImportUsersResult["failed"] = [];
  let created = 0;
  for (const row of parsed.rows) {
    const key = row.input.email.trim().toLowerCase();
    if (key && seen.has(key)) {
      failed.push({ row: row.rowNumber, email: row.input.email, error: "Email ganda di dalam file." });
      continue;
    }
    seen.add(key);
    const res = await createOne(db, row.input, targetTenant, row.profile);
    if (res.success) created++;
    else failed.push({ row: row.rowNumber, email: row.input.email, error: res.error ?? "Gagal." });
  }

  if (created > 0) {
    revalidatePath("/manajemen-user");
    revalidatePath("/kelola-daerah");
    revalidatePath("/dashboard");
  }
  return { success: true, created, failed };
}

/** Membuat satu akun + profil pada `targetTenant`. Pemanggil wajib sudah memvalidasi otorisasi. */
async function createOne(
  db: AdminDb,
  input: CreateUserInput,
  targetTenant: TenantInfo,
  profile?: Partial<AdminProfileInput>
): Promise<UserActionResult> {
  const parsed = createUserSchema.safeParse({
    ...input,
    password: resolveInitialPassword(input?.password, input?.role, targetTenant.isPusat),
  });
  if (!parsed.success) return { success: false, error: firstIssue(parsed.error) };
  const { email, password, role } = parsed.data;

  if (!isRoleAllowedForTenant(role, targetTenant.isPusat)) {
    return {
      success: false,
      error: `Untuk wilayah ${targetTenant.nama}, peran hanya boleh Admin atau Peserta.`,
    };
  }

  const profileParsed = parseProfile(profile);
  if (!profileParsed.ok) return { success: false, error: profileParsed.error };

  const { data, error } = await db.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: {
      tenant_id: targetTenant.id,
      ...(!targetTenant.isPusat && role === "peserta" ? regionalPasswordMetadata(password) : {}),
    },
  });
  if (error || !data?.user) {
    console.error("createUserAction gagal:", error?.code, error?.message);
    return { success: false, error: error ? mapAuthError(error) : "Gagal membuat akun." };
  }

  const values = {
    ...(profileParsed.data ?? {}),
    role,
    tenant_id: targetTenant.id,
  };
  const { error: profileError } = await db.from("profiles").update(values).eq("id", data.user.id);
  if (profileError) {
    console.error("createUserAction set profil gagal:", profileError.code, profileError.message);
    await db.auth.admin.deleteUser(data.user.id);
    return {
      success: false,
      error:
        profileError.code === "23505"
          ? `${DUPLICATE_PARTICIPANT} Akun dibatalkan.`
          : "Gagal menyimpan peran/profil, akun dibatalkan. Pastikan migrasi profiles sudah dijalankan.",
    };
  }

  return {
    success: true,
    message: `Akun ${email} berhasil dibuat sebagai ${ROLE_LABEL[role]} (${targetTenant.nama}).`,
  };
}

export async function updateUserAction(
  id: string,
  input: UpdateUserInput,
  profile?: Partial<AdminProfileInput>
): Promise<UserActionResult> {
  const ctx = await getAdminContext({ allowAllScope: true });
  if (!ctx) return DENIED;

  const idParsed = userIdSchema.safeParse(id);
  if (!idParsed.success) return { success: false, error: firstIssue(idParsed.error) };
  const profileParsed = parseProfile(profile);
  if (!profileParsed.ok) return { success: false, error: profileParsed.error };
  const profileFields = profileParsed.data;

  const parsed =
    profileFields && Object.keys(input).length === 0
      ? ({ success: true, data: {} } as const)
      : updateUserSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: firstIssue(parsed.error) };
  const { email, role, password } = parsed.data as { email?: string; role?: UserRole; password?: string };

  const db = createAdminClient();
  const { data: found, error: findError } = await db.auth.admin.getUserById(idParsed.data);
  if (findError || !found?.user) return { success: false, error: "Pengguna tidak ditemukan." };

  const current = await getProfileRoleAndTenant(db, idParsed.data);
  if (!assertTenantAccess(ctx, current.tenantId)) {
    return CROSS_TENANT_DENIED;
  }

  const targetTenant = ctx.allTenants.find((t) => t.id === current.tenantId) ?? ctx.ownTenant;
  if (role !== undefined) {
    if (!isRoleAllowedForTenant(role, targetTenant.isPusat)) {
      return {
        success: false,
        error: `Untuk wilayah ${targetTenant.nama}, peran hanya boleh Admin atau Peserta.`,
      };
    }
    if (role !== current.role) {
      if (idParsed.data === ctx.user.id) {
        return { success: false, error: "Anda tidak dapat mengubah peran akun Anda sendiri." };
      }
      if (
        current.role === "admin" &&
        current.tenantId &&
        !(await hasOtherActiveAdmin(db, idParsed.data, current.tenantId))
      ) {
        return { success: false, error: "Tidak dapat menurunkan admin terakhir yang aktif." };
      }
    }
  }

  const regionalParticipant = !targetTenant.isPusat && (role ?? current.role) === "peserta";
  if (
    !targetTenant.isPusat &&
    role === "admin" &&
    current.role === "peserta" &&
    (password === RAKERWIL_PASSWORD || (!password && usesRakerwilDefault(found.user, targetTenant.id)))
  ) {
    return { success: false, error: "Tetapkan kata sandi pribadi sebelum mengangkat peserta menjadi admin." };
  }
  if (regionalParticipant && current.role === "admin" && password === RAKERWIL_PASSWORD) {
    return { success: false, error: "Simpan perubahan peran sebelum memakai kata sandi bawaan peserta." };
  }

  if (email !== undefined || password !== undefined) {
    const attrs: {
      email?: string;
      password?: string;
      email_confirm?: boolean;
      app_metadata?: Record<string, unknown>;
    } = {};
    if (email !== undefined) {
      attrs.email = email;
      attrs.email_confirm = true;
    }
    if (password !== undefined) {
      attrs.password = password;
      if (regionalParticipant) {
        attrs.app_metadata = { tenant_id: targetTenant.id, ...regionalPasswordMetadata(password) };
      } else if (found.user.app_metadata?.rakerwil_password) {
        attrs.app_metadata = { rakerwil_password: null };
      }
    }
    const { error } = await db.auth.admin.updateUserById(idParsed.data, attrs);
    if (error) {
      console.error("updateUserAction auth gagal:", error.code, error.message);
      return { success: false, error: mapAuthError(error) };
    }
  }

  if (role !== undefined || profileFields) {
    const values = { ...(profileFields ?? {}), ...(role !== undefined ? { role } : {}) };
    const { error } = await db.from("profiles").update(values).eq("id", idParsed.data);
    if (error) {
      console.error("updateUserAction profil gagal:", error.code, error.message);
      if (error.code === "23505") return { success: false, error: DUPLICATE_PARTICIPANT };
      return { success: false, error: profileFields ? "Gagal menyimpan data profil." : "Gagal mengubah peran pengguna." };
    }
  }

  return done("Data pengguna diperbarui.");
}

export async function setUserActiveAction(id: string, active: boolean): Promise<UserActionResult> {
  const ctx = await getAdminContext({ allowAllScope: true });
  if (!ctx) return DENIED;

  const idParsed = userIdSchema.safeParse(id);
  if (!idParsed.success) return { success: false, error: firstIssue(idParsed.error) };

  const db = createAdminClient();
  const current = await getProfileRoleAndTenant(db, idParsed.data);
  if (!assertTenantAccess(ctx, current.tenantId)) {
    return CROSS_TENANT_DENIED;
  }

  if (!active) {
    if (idParsed.data === ctx.user.id) {
      return { success: false, error: "Anda tidak dapat menonaktifkan akun Anda sendiri." };
    }
    if (
      current.role === "admin" &&
      current.tenantId &&
      !(await hasOtherActiveAdmin(db, idParsed.data, current.tenantId))
    ) {
      return { success: false, error: "Tidak dapat menonaktifkan admin terakhir yang aktif." };
    }
  }

  const { error } = await db.auth.admin.updateUserById(idParsed.data, {
    ban_duration: active ? "none" : BAN_FOREVER,
  });
  if (error) {
    console.error("setUserActiveAction gagal:", error.code, error.message);
    return { success: false, error: mapAuthError(error) };
  }
  return done(active ? "Akun diaktifkan kembali." : "Akun dinonaktifkan.");
}

export async function deleteUserAction(id: string): Promise<UserActionResult> {
  const ctx = await getAdminContext({ allowAllScope: true });
  if (!ctx) return DENIED;

  const idParsed = userIdSchema.safeParse(id);
  if (!idParsed.success) return { success: false, error: firstIssue(idParsed.error) };
  if (idParsed.data === ctx.user.id) {
    return { success: false, error: "Anda tidak dapat menghapus akun Anda sendiri." };
  }

  const db = createAdminClient();
  const current = await getProfileRoleAndTenant(db, idParsed.data);
  if (!assertTenantAccess(ctx, current.tenantId)) {
    return CROSS_TENANT_DENIED;
  }

  if (
    current.role === "admin" &&
    current.tenantId &&
    !(await hasOtherActiveAdmin(db, idParsed.data, current.tenantId))
  ) {
    return { success: false, error: "Tidak dapat menghapus admin terakhir yang aktif." };
  }

  // Profil ikut terhapus lewat on delete cascade.
  const { error } = await db.auth.admin.deleteUser(idParsed.data);
  if (error) {
    console.error("deleteUserAction gagal:", error.code, error.message);
    return { success: false, error: mapAuthError(error) };
  }
  return done("Akun dihapus.");
}
