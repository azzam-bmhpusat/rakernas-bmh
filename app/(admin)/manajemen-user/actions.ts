"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { assertTenantAccess, getAdminContext, type AdminContext } from "@/lib/auth/admin-context";
import type { TenantInfo } from "@/lib/tenant";
import { isBanned } from "@/lib/user-row";
import {
  resolveInitialPassword,
  regionalPasswordMetadata,
  RAKERWIL_PASSWORD,
  usesRakerwilDefault,
} from "@/lib/participant-account";
import { IMPORT_MAX_BYTES, parseUserImportWorkbook } from "@/lib/user-import";
import { adminProfileSchema, type AdminProfileInput } from "@/lib/profile-contact";
import {
  bulkDeleteUsersSchema,
  createUserSchema,
  emailSchema,
  roleSchema,
  updateUserSchema,
  userIdSchema,
  type BulkDeleteUsersInput,
  type CreateUserInput,
  type UpdateUserInput,
  DEFAULT_ROLE,
  isRoleAllowedForTenant,
  toUserRole,
  ROLE_LABEL,
  type UserRole,
} from "@/lib/user-schema";

export interface UserActionResult {
  success: boolean;
  message?: string;
  error?: string;
  linked?: boolean;
}

export interface LinkableUserCandidate {
  id: string;
  email: string;
  nama: string | null;
  perwakilanDaerah: string | null;
  originTenantName: string;
}

export interface SearchLinkableUsersResult {
  success: boolean;
  users: LinkableUserCandidate[];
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

function unwrapTenantName(raw: unknown): string {
  const obj = Array.isArray(raw) ? raw[0] : raw;
  const nama = (obj as { nama?: string } | null | undefined)?.nama;
  return nama?.trim() || "wilayah lain";
}

async function getProfileRoleAndTenant(
  db: AdminDb,
  id: string
): Promise<{ role: UserRole; tenantId: string | null; originName: string }> {
  const { data } = await db
    .from("profiles")
    .select("role, tenant_id, tenants!profiles_tenant_id_fkey(nama)")
    .eq("id", id)
    .maybeSingle();
  return {
    role: toUserRole(data?.role),
    tenantId: (data?.tenant_id as string | null | undefined) ?? null,
    originName: unwrapTenantName((data as { tenants?: unknown } | null)?.tenants),
  };
}

async function getMembershipRole(
  db: AdminDb,
  userId: string,
  tenantId: string
): Promise<UserRole | null> {
  try {
    const utmTable = db.from("user_tenant_memberships");
    if (typeof utmTable?.select !== "function") return null;
    const { data, error } = await utmTable
      .select("role")
      .eq("user_id", userId)
      .eq("tenant_id", tenantId)
      .maybeSingle();
    if (error || !data) return null;
    return toUserRole((data as { role?: unknown }).role);
  } catch {
    return null;
  }
}

async function listAdminTenantIdsForUser(db: AdminDb, userId: string): Promise<string[]> {
  try {
    const utmTable = db.from("user_tenant_memberships");
    if (typeof utmTable?.select !== "function") return [];
    const { data, error } = await utmTable
      .select("tenant_id")
      .eq("user_id", userId)
      .eq("role", "admin");
    if (error || !Array.isArray(data)) return [];
    return data.map((r) => (r as { tenant_id: string }).tenant_id).filter(Boolean);
  } catch {
    return [];
  }
}

/** Apakah masih ada admin LAIN yang aktif di tenant yang sama? Mencegah terkunci dari panel. */
async function hasOtherActiveAdmin(db: AdminDb, exceptId: string, tenantId: string): Promise<boolean> {
  let rows: { id: string }[] = [];
  let usedMemberships = false;
  try {
    const utmTable = db.from("user_tenant_memberships");
    if (typeof utmTable?.select === "function") {
      const { data, error } = await utmTable
        .select("user_id")
        .eq("role", "admin")
        .eq("tenant_id", tenantId)
        .neq("user_id", exceptId);
      if (!error && Array.isArray(data)) {
        usedMemberships = true;
        rows = data.map((r) => ({ id: (r as { user_id: string }).user_id }));
      }
    }
  } catch {
    // Fallback ke tabel profiles untuk mock test lama.
  }

  if (!usedMemberships) {
    const { data } = await db
      .from("profiles")
      .select("id")
      .eq("role", "admin")
      .eq("tenant_id", tenantId)
      .neq("id", exceptId);
    rows = (data ?? []) as { id: string }[];
  }

  for (const row of rows) {
    const { data: found } = await db.auth.admin.getUserById(row.id);
    if (found?.user && !isBanned(found.user.banned_until)) return true;
  }
  return false;
}

/** Mengumpulkan ID seluruh admin yang aktif (tidak diblokir) di suatu tenant. */
async function getActiveAdminIds(db: AdminDb, tenantId: string): Promise<Set<string>> {
  let rows: { id: string }[] = [];
  let usedMemberships = false;
  try {
    const utmTable = db.from("user_tenant_memberships");
    if (typeof utmTable?.select === "function") {
      const { data, error } = await utmTable
        .select("user_id")
        .eq("role", "admin")
        .eq("tenant_id", tenantId);
      if (!error && Array.isArray(data)) {
        usedMemberships = true;
        rows = data.map((r) => ({ id: (r as { user_id: string }).user_id }));
      }
    }
  } catch {
    // Fallback ke tabel profiles untuk mock test lama.
  }

  if (!usedMemberships) {
    const { data } = await db
      .from("profiles")
      .select("id")
      .eq("role", "admin")
      .eq("tenant_id", tenantId);
    rows = (data ?? []) as { id: string }[];
  }

  const activeIds = new Set<string>();
  for (const row of rows) {
    const { data: found } = await db.auth.admin.getUserById(row.id);
    if (found?.user && !isBanned(found.user.banned_until)) {
      activeIds.add(row.id);
    }
  }
  return activeIds;
}

/** Menjalankan worker async dengan batas konkurensi. */
async function runWithConcurrency<T>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<void>
): Promise<void> {
  if (items.length === 0) return;
  let index = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (index < items.length) {
      const current = index++;
      await worker(items[current]);
    }
  });
  await Promise.all(workers);
}

function mapAuthError(error: { code?: string; status?: number; message: string }): string {
  if (
    error.code === "email_exists" ||
    error.code === "user_already_exists" ||
    /already|registered/i.test(error.message)
  ) {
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

function done(message: string, linked?: boolean): UserActionResult {
  revalidatePath("/manajemen-user");
  revalidatePath("/kelola-daerah");
  revalidatePath("/dashboard");
  revalidatePath("/rekap-kehadiran");
  revalidatePath("/kelola-konten/kamar-hotel");
  return { success: true, message, ...(linked ? { linked: true } : {}) };
}

function resolveTargetTenant(ctx: AdminContext, requestedTenantId?: string): TenantInfo | null {
  if (!ctx.isSuperAdmin) {
    if (requestedTenantId) {
      return ctx.allTenants.find((t) => t.id === requestedTenantId) ?? null;
    }
    return ctx.activeTenant ?? ctx.ownTenant;
  }
  if (requestedTenantId) {
    return ctx.allTenants.find((t) => t.id === requestedTenantId) ?? null;
  }
  return ctx.activeTenant ?? ctx.ownTenant;
}

/** Mencari akun yang sudah terdaftar di wilayah lain untuk ditautkan ke `targetTenant`. */
export async function searchLinkableUsersAction(
  query: string,
  requestedTenantId?: string
): Promise<SearchLinkableUsersResult> {
  const ctx = await getAdminContext({ allowAllScope: true });
  if (!ctx) return { success: false, users: [], error: DENIED.error };

  const targetTenant = resolveTargetTenant(ctx, requestedTenantId);
  if (!targetTenant) return { success: false, users: [], error: "Wilayah tujuan tidak ditemukan." };

  const clean = query.trim();
  if (clean.length < 2) return { success: true, users: [] };

  const db = createAdminClient();
  const escaped = clean.replace(/[\\%_]/g, "\\$&");
  const pattern = JSON.stringify(`%${escaped}%`);

  const [existingRes, matchesRes] = await Promise.all([
    db.from("user_tenant_memberships").select("user_id").eq("tenant_id", targetTenant.id),
    db
      .from("profiles")
      .select("id, email, nama, perwakilan_daerah, role, tenant_id, tenants!profiles_tenant_id_fkey(nama)")
      .neq("role", "user")
      .or(`email.ilike.${pattern},nama.ilike.${pattern}`)
      .order("nama", { ascending: true, nullsFirst: false })
      .limit(20),
  ]);

  if (matchesRes.error) {
    return { success: false, users: [], error: "Gagal mencari akun yang sudah ada." };
  }

  const alreadyMemberIds = new Set(
    ((existingRes.data ?? []) as { user_id: string }[]).map((r) => r.user_id)
  );

  const users: LinkableUserCandidate[] = [];
  for (const row of (matchesRes.data ?? []) as unknown as {
    id: string;
    email: string | null;
    nama: string | null;
    perwakilan_daerah: string | null;
    tenant_id: string;
    tenants: unknown;
  }[]) {
    if (!row.email) continue;
    if (alreadyMemberIds.has(row.id) || row.tenant_id === targetTenant.id) continue;
    users.push({
      id: row.id,
      email: row.email,
      nama: row.nama?.trim() || null,
      perwakilanDaerah: row.perwakilan_daerah?.trim() || null,
      originTenantName: unwrapTenantName(row.tenants),
    });
    if (users.length >= 8) break;
  }

  return { success: true, users };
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
  return res.success ? done(res.message!, res.linked) : res;
}

export interface ImportUsersResult {
  success: boolean;
  error?: string;
  created: number;
  linked: number;
  failed: { row: number; email: string; error: string }[];
}

export async function importUsersAction(
  formData: FormData,
  requestedTenantId?: string
): Promise<ImportUsersResult> {
  const fail = (error: string): ImportUsersResult => ({
    success: false,
    error,
    created: 0,
    linked: 0,
    failed: [],
  });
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
  let linked = 0;
  for (const row of parsed.rows) {
    const key = row.input.email.trim().toLowerCase();
    if (key && seen.has(key)) {
      failed.push({ row: row.rowNumber, email: row.input.email, error: "Email ganda di dalam file." });
      continue;
    }
    seen.add(key);
    const res = await createOne(db, row.input, targetTenant, row.profile);
    if (res.success) {
      if (res.linked) linked++;
      else created++;
    } else {
      failed.push({ row: row.rowNumber, email: row.input.email, error: res.error ?? "Gagal." });
    }
  }

  if (created > 0 || linked > 0) {
    revalidatePath("/manajemen-user");
    revalidatePath("/kelola-daerah");
    revalidatePath("/dashboard");
    revalidatePath("/rekap-kehadiran");
    revalidatePath("/kelola-konten/kamar-hotel");
  }
  return { success: true, created, linked, failed };
}

interface AuthUserLookupRow {
  id: string;
  email: string;
  last_sign_in_at: string | null;
  raw_app_meta_data: Record<string, unknown> | null;
}

async function findAuthUserByEmail(
  db: AdminDb,
  normalizedEmail: string
): Promise<AuthUserLookupRow | null> {
  try {
    if (typeof db.rpc !== "function") return null;
    const { data, error } = await db.rpc("find_auth_user_by_email", {
      target_email: normalizedEmail,
    });
    if (error || !Array.isArray(data) || data.length === 0) return null;
    return data[0] as AuthUserLookupRow;
  } catch {
    return null;
  }
}

async function linkExistingProfileToTenant(
  db: AdminDb,
  existingId: string,
  originTenantId: string | null,
  originName: string,
  normalizedEmail: string,
  requestedRole: UserRole,
  targetTenant: TenantInfo
): Promise<UserActionResult> {
  const existingMembershipRole = await getMembershipRole(db, existingId, targetTenant.id);
  if (existingMembershipRole !== null || originTenantId === targetTenant.id) {
    return {
      success: false,
      error: `Akun ${normalizedEmail} sudah terdaftar di ${targetTenant.nama}.`,
    };
  }

  const { error: linkError } = await db
    .from("user_tenant_memberships")
    .insert({
      user_id: existingId,
      tenant_id: targetTenant.id,
      role: requestedRole,
    });

  if (linkError) {
    if (linkError.code === "23505") {
      return {
        success: false,
        error: `Akun ${normalizedEmail} sudah terdaftar di ${targetTenant.nama}.`,
      };
    }
    console.error("createUserAction link membership gagal:", linkError.code, linkError.message);
    return { success: false, error: "Gagal menautkan akun ke wilayah ini." };
  }

  return {
    success: true,
    linked: true,
    message: `Akun ${normalizedEmail} (asal ${originName}) berhasil ditautkan sebagai ${ROLE_LABEL[requestedRole]} di ${targetTenant.nama}. Kata sandi lama tetap berlaku.`,
  };
}

/**
 * Membuat satu akun + profil pada `targetTenant`, menautkan akun yang sudah terdaftar
 * di wilayah lain (tanpa menimpa kata sandi lama maupun data profil asal), atau memulihkan
 * akun yatim di `auth.users` yang belum memiliki baris `public.profiles`.
 * Pemanggil wajib sudah memvalidasi otorisasi.
 */
async function createOne(
  db: AdminDb,
  input: CreateUserInput,
  targetTenant: TenantInfo,
  profile?: Partial<AdminProfileInput>
): Promise<UserActionResult> {
  // Validasi email & role terlebih dahulu sebelum validasi password agar auto-link tidak mensyaratkan password.
  const emailParsed = emailSchema.safeParse(input?.email);
  if (!emailParsed.success) return { success: false, error: firstIssue(emailParsed.error) };
  const roleParsed = roleSchema.safeParse(input?.role);
  if (!roleParsed.success) return { success: false, error: firstIssue(roleParsed.error) };

  const normalizedEmail = emailParsed.data;
  const requestedRole = roleParsed.data;

  if (!isRoleAllowedForTenant(requestedRole, targetTenant.isPusat)) {
    return {
      success: false,
      error: `Untuk wilayah ${targetTenant.nama}, peran hanya boleh Admin atau Peserta.`,
    };
  }

  // Cek apakah akun dengan email ini sudah ada di profiles (untuk auto-link lintas tenant).
  try {
    const profilesTable = db.from("profiles");
    if (typeof profilesTable?.select === "function") {
      const { data: existingProfile } = await profilesTable
        .select("id, email, tenant_id, tenants!profiles_tenant_id_fkey(nama)")
        .ilike("email", normalizedEmail)
        .maybeSingle();

      if (existingProfile?.id) {
        return linkExistingProfileToTenant(
          db,
          existingProfile.id as string,
          (existingProfile.tenant_id as string | undefined) ?? null,
          unwrapTenantName((existingProfile as { tenants?: unknown }).tenants),
          normalizedEmail,
          requestedRole,
          targetTenant
        );
      }
    }
  } catch {
    // Fallback ke alur berikutnya bila mock test lama tidak mengimplementasikan .ilike().
  }

  // Cek apakah akun sudah ada di auth.users (mis. akun yatim tanpa baris profiles atau email out-of-sync).
  const existingAuth = await findAuthUserByEmail(db, normalizedEmail);
  if (existingAuth?.id) {
    const { data: profById } = await db
      .from("profiles")
      .select("id, email, tenant_id, tenants!profiles_tenant_id_fkey(nama)")
      .eq("id", existingAuth.id)
      .maybeSingle();

    if (profById?.id) {
      if (!profById.email) {
        await db.from("profiles").update({ email: normalizedEmail }).eq("id", existingAuth.id);
      }
      return linkExistingProfileToTenant(
        db,
        profById.id as string,
        (profById.tenant_id as string | undefined) ?? null,
        unwrapTenantName((profById as { tenants?: unknown }).tenants),
        normalizedEmail,
        requestedRole,
        targetTenant
      );
    }

    // Kasus B: akun yatim di auth.users tanpa baris di public.profiles.
    const profileParsed = parseProfile(profile);
    if (!profileParsed.ok) return { success: false, error: profileParsed.error };

    const explicitPassword = input?.password?.trim() ?? "";
    const shouldSetPassword = !existingAuth.last_sign_in_at || explicitPassword.length > 0;
    let passwordToSet: string | undefined;

    if (shouldSetPassword) {
      const resolvedPassword = resolveInitialPassword(
        input?.password,
        requestedRole,
        targetTenant.isPusat
      );
      const parsed = createUserSchema.safeParse({
        ...input,
        email: normalizedEmail,
        role: requestedRole,
        password: resolvedPassword,
      });
      if (!parsed.success) return { success: false, error: firstIssue(parsed.error) };
      passwordToSet = parsed.data.password;
    }

    const { error: authUpdateError } = await db.auth.admin.updateUserById(existingAuth.id, {
      email_confirm: true,
      ...(passwordToSet !== undefined ? { password: passwordToSet } : {}),
      app_metadata: {
        ...(existingAuth.raw_app_meta_data ?? {}),
        tenant_id: targetTenant.id,
        ...(!targetTenant.isPusat && requestedRole === "peserta" && passwordToSet !== undefined
          ? regionalPasswordMetadata(passwordToSet)
          : {}),
      },
    });
    if (authUpdateError) {
      console.error("createUserAction pulihkan auth gagal:", authUpdateError.code, authUpdateError.message);
      return { success: false, error: mapAuthError(authUpdateError) };
    }

    const { error: insertProfileError } = await db.from("profiles").insert({
      id: existingAuth.id,
      email: normalizedEmail,
      ...(profileParsed.data ?? {}),
      role: requestedRole,
      tenant_id: targetTenant.id,
    });
    if (insertProfileError) {
      console.error("createUserAction pulihkan profil gagal:", insertProfileError.code, insertProfileError.message);
      // Jangan menghapus akun auth.users yang sudah ada sebelumnya.
      return {
        success: false,
        error:
          insertProfileError.code === "23505"
            ? `${DUPLICATE_PARTICIPANT} Akun tidak dihapus.`
            : "Gagal memulihkan data profil akun. Coba lagi.",
      };
    }

    return {
      success: true,
      message: `Akun ${normalizedEmail} berhasil dipulihkan dan didaftarkan sebagai ${ROLE_LABEL[requestedRole]} (${targetTenant.nama}).`,
    };
  }

  const parsed = createUserSchema.safeParse({
    ...input,
    email: normalizedEmail,
    role: requestedRole,
    password: resolveInitialPassword(input?.password, requestedRole, targetTenant.isPusat),
  });
  if (!parsed.success) return { success: false, error: firstIssue(parsed.error) };
  const { email, password, role } = parsed.data;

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
  profile?: Partial<AdminProfileInput>,
  requestedTenantId?: string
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
  const scopeTenantId = ctx.isSuperAdmin
    ? (requestedTenantId ?? current.tenantId ?? ctx.activeTenantId)
    : (requestedTenantId && assertTenantAccess(ctx, requestedTenantId)
        ? requestedTenantId
        : (ctx.activeTenantId ?? ctx.ownTenant.id));

  if (!scopeTenantId) return CROSS_TENANT_DENIED;
  if (!ctx.isSuperAdmin && !assertTenantAccess(ctx, scopeTenantId)) {
    return CROSS_TENANT_DENIED;
  }

  const membershipRole = await getMembershipRole(db, idParsed.data, scopeTenantId);
  const isMemberInScope = membershipRole !== null || current.tenantId === scopeTenantId;
  if (!ctx.isSuperAdmin && !isMemberInScope) {
    return CROSS_TENANT_DENIED;
  }

  const isOriginTenant = current.tenantId === scopeTenantId;
  const targetTenant = ctx.allTenants.find((t) => t.id === scopeTenantId) ?? ctx.ownTenant;
  const currentRoleInScope = membershipRole ?? current.role;

  // Admin Daerah tidak boleh mengubah email, kata sandi, atau profil asal akun tautan.
  if (!ctx.isSuperAdmin && !isOriginTenant) {
    if (email !== undefined || password !== undefined || profileFields) {
      return {
        success: false,
        error: `Akun ini berasal dari ${current.originName}. Anda hanya dapat mengubah perannya di ${targetTenant.nama}.`,
      };
    }
    if (role === undefined) {
      return { success: false, error: "Tidak ada perubahan peran yang dikirim." };
    }
    if (!isRoleAllowedForTenant(role, targetTenant.isPusat)) {
      return {
        success: false,
        error: `Untuk wilayah ${targetTenant.nama}, peran hanya boleh Admin atau Peserta.`,
      };
    }
    if (role !== currentRoleInScope) {
      if (idParsed.data === ctx.user.id) {
        return { success: false, error: "Anda tidak dapat mengubah peran akun Anda sendiri." };
      }
      if (
        currentRoleInScope === "admin" &&
        !(await hasOtherActiveAdmin(db, idParsed.data, scopeTenantId))
      ) {
        return { success: false, error: "Tidak dapat menurunkan admin terakhir yang aktif." };
      }
      const { error } = await db
        .from("user_tenant_memberships")
        .update({ role })
        .eq("user_id", idParsed.data)
        .eq("tenant_id", scopeTenantId);
      if (error) {
        console.error("updateUserAction membership role gagal:", error.code, error.message);
        return { success: false, error: "Gagal mengubah peran pengguna di wilayah ini." };
      }
    }
    return done("Peran pengguna di wilayah ini diperbarui.");
  }

  // Jalur Super Admin atau Admin pada wilayah asal akun.
  if (role !== undefined) {
    if (!isRoleAllowedForTenant(role, targetTenant.isPusat)) {
      return {
        success: false,
        error: `Untuk wilayah ${targetTenant.nama}, peran hanya boleh Admin atau Peserta.`,
      };
    }
    if (role !== currentRoleInScope) {
      if (idParsed.data === ctx.user.id && scopeTenantId === (ctx.activeTenantId ?? scopeTenantId)) {
        return { success: false, error: "Anda tidak dapat mengubah peran akun Anda sendiri." };
      }
      if (
        currentRoleInScope === "admin" &&
        !(await hasOtherActiveAdmin(db, idParsed.data, scopeTenantId))
      ) {
        return { success: false, error: "Tidak dapat menurunkan admin terakhir yang aktif." };
      }
    }
  }

  const regionalParticipant = !targetTenant.isPusat && (role ?? currentRoleInScope) === "peserta";
  if (
    isOriginTenant &&
    !targetTenant.isPusat &&
    role === "admin" &&
    current.role === "peserta" &&
    (password === RAKERWIL_PASSWORD || (!password && usesRakerwilDefault(found.user, targetTenant.id)))
  ) {
    return { success: false, error: "Tetapkan kata sandi pribadi sebelum mengangkat peserta menjadi admin." };
  }
  if (isOriginTenant && regionalParticipant && current.role === "admin" && password === RAKERWIL_PASSWORD) {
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
      if (isOriginTenant && regionalParticipant) {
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

  if (role !== undefined && !isOriginTenant) {
    const { error } = await db
      .from("user_tenant_memberships")
      .update({ role })
      .eq("user_id", idParsed.data)
      .eq("tenant_id", scopeTenantId);
    if (error) {
      console.error("updateUserAction membership role gagal:", error.code, error.message);
      return { success: false, error: "Gagal mengubah peran pengguna di wilayah ini." };
    }
  }

  if ((role !== undefined && isOriginTenant) || profileFields) {
    const values = {
      ...(profileFields ?? {}),
      ...(role !== undefined && isOriginTenant ? { role } : {}),
    };
    const { error } = await db.from("profiles").update(values).eq("id", idParsed.data);
    if (error) {
      console.error("updateUserAction profil gagal:", error.code, error.message);
      if (error.code === "23505") return { success: false, error: DUPLICATE_PARTICIPANT };
      return {
        success: false,
        error: profileFields ? "Gagal menyimpan data profil." : "Gagal mengubah peran pengguna.",
      };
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
    if (!ctx.isSuperAdmin && current.tenantId) {
      const ownScope = ctx.activeTenant ?? ctx.ownTenant;
      const membershipRole = await getMembershipRole(db, idParsed.data, ownScope.id);
      if (membershipRole !== null) {
        return {
          success: false,
          error: `Akun ini berasal dari ${current.originName} sehingga tidak dapat dinonaktifkan dari ${ownScope.nama}. Gunakan 'Lepas dari ${ownScope.nama}' untuk mencabut aksesnya.`,
        };
      }
    }
    return CROSS_TENANT_DENIED;
  }

  if (!active) {
    if (idParsed.data === ctx.user.id) {
      return { success: false, error: "Anda tidak dapat menonaktifkan akun Anda sendiri." };
    }
    const adminTenantIds = await listAdminTenantIdsForUser(db, idParsed.data);
    const tenantsToCheck =
      adminTenantIds.length > 0
        ? adminTenantIds
        : current.role === "admin" && current.tenantId
          ? [current.tenantId]
          : [];
    for (const tid of tenantsToCheck) {
      if (!(await hasOtherActiveAdmin(db, idParsed.data, tid))) {
        return { success: false, error: "Tidak dapat menonaktifkan admin terakhir yang aktif." };
      }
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

export async function deleteUserAction(
  id: string,
  requestedTenantId?: string
): Promise<UserActionResult> {
  const ctx = await getAdminContext({ allowAllScope: true });
  if (!ctx) return DENIED;

  const idParsed = userIdSchema.safeParse(id);
  if (!idParsed.success) return { success: false, error: firstIssue(idParsed.error) };

  const db = createAdminClient();
  const current = await getProfileRoleAndTenant(db, idParsed.data);
  const scopeTenantId = ctx.isSuperAdmin
    ? (requestedTenantId ?? current.tenantId ?? ctx.activeTenantId)
    : (requestedTenantId && assertTenantAccess(ctx, requestedTenantId)
        ? requestedTenantId
        : (ctx.activeTenantId ?? ctx.ownTenant.id));

  if (!ctx.isSuperAdmin && (!scopeTenantId || !assertTenantAccess(ctx, scopeTenantId))) {
    return CROSS_TENANT_DENIED;
  }

  // Jika menghapus dari wilayah tautan (bukan wilayah asal), cukup cabut keanggotaan tanpa menghapus akun global.
  if (scopeTenantId && current.tenantId !== scopeTenantId) {
    const membershipRole = await getMembershipRole(db, idParsed.data, scopeTenantId);
    if (membershipRole === null) {
      return CROSS_TENANT_DENIED;
    }
    if (idParsed.data === ctx.user.id && membershipRole === "admin") {
      return { success: false, error: "Anda tidak dapat mencabut peran admin akun Anda sendiri." };
    }
    if (membershipRole === "admin" && !(await hasOtherActiveAdmin(db, idParsed.data, scopeTenantId))) {
      return { success: false, error: "Tidak dapat mencabut admin terakhir yang aktif di wilayah ini." };
    }

    await db
      .from("hotel_room_occupants")
      .delete()
      .eq("profile_id", idParsed.data)
      .eq("tenant_id", scopeTenantId);

    const { error } = await db
      .from("user_tenant_memberships")
      .delete()
      .eq("user_id", idParsed.data)
      .eq("tenant_id", scopeTenantId);
    if (error) {
      console.error("deleteUserAction unlink gagal:", error.code, error.message);
      return { success: false, error: "Gagal mencabut keanggotaan dari wilayah ini." };
    }

    const tenantName = ctx.allTenants.find((t) => t.id === scopeTenantId)?.nama ?? "wilayah ini";
    return done(`Keanggotaan dicabut dari ${tenantName}. Akun asal tetap aktif.`);
  }

  if (idParsed.data === ctx.user.id) {
    return { success: false, error: "Anda tidak dapat menghapus akun Anda sendiri." };
  }
  if (!assertTenantAccess(ctx, current.tenantId)) {
    return CROSS_TENANT_DENIED;
  }

  const adminTenantIds = await listAdminTenantIdsForUser(db, idParsed.data);
  const tenantsToCheck =
    adminTenantIds.length > 0
      ? adminTenantIds
      : current.role === "admin" && current.tenantId
        ? [current.tenantId]
        : [];
  for (const tid of tenantsToCheck) {
    if (!(await hasOtherActiveAdmin(db, idParsed.data, tid))) {
      return { success: false, error: "Tidak dapat menghapus admin terakhir yang aktif." };
    }
  }

  // Profil dan keanggotaan ikut terhapus lewat on delete cascade.
  const { error } = await db.auth.admin.deleteUser(idParsed.data);
  if (error) {
    console.error("deleteUserAction gagal:", error.code, error.message);
    return { success: false, error: mapAuthError(error) };
  }
  return done("Akun dihapus.");
}

export interface BulkDeleteUsersResult {
  success: boolean;
  message?: string;
  error?: string;
  deletedIds: string[];
  unlinkedIds: string[];
  failed: { id: string; error: string }[];
}

const PROFILE_CHUNK_SIZE = 100;
const BULK_DELETE_CONCURRENCY = 5;

export async function bulkDeleteUsersAction(
  input: BulkDeleteUsersInput
): Promise<BulkDeleteUsersResult> {
  const failAll = (error: string): BulkDeleteUsersResult => ({
    success: false,
    error,
    deletedIds: [],
    unlinkedIds: [],
    failed: [],
  });

  const ctx = await getAdminContext({ allowAllScope: true });
  if (!ctx) return failAll(DENIED.error!);

  const parsed = bulkDeleteUsersSchema.safeParse(input);
  if (!parsed.success) return failAll(firstIssue(parsed.error));

  const uniqueIds = Array.from(new Set(parsed.data.ids));
  const requestedTenantId = parsed.data.tenantId;
  const db = createAdminClient();

  const profileMap = new Map<string, { role: UserRole; tenantId: string | null }>();
  for (let i = 0; i < uniqueIds.length; i += PROFILE_CHUNK_SIZE) {
    const chunk = uniqueIds.slice(i, i + PROFILE_CHUNK_SIZE);
    const { data, error } = await db
      .from("profiles")
      .select("id, role, tenant_id")
      .in("id", chunk);
    if (error) {
      console.error("bulkDeleteUsersAction gagal memuat profiles:", error.code, error.message);
      return failAll("Gagal memverifikasi data pengguna.");
    }
    for (const row of data ?? []) {
      profileMap.set(row.id as string, {
        role: toUserRole(row.role),
        tenantId: (row.tenant_id as string | null | undefined) ?? null,
      });
    }
  }

  const deletedIds: string[] = [];
  const unlinkedIds: string[] = [];
  const failed: BulkDeleteUsersResult["failed"] = [];
  const unlinkTargets: { id: string; tenantId: string; isAdmin: boolean }[] = [];
  const adminDeleteTargets: { id: string; adminTenants: string[] }[] = [];
  const nonAdminDeleteTargets: string[] = [];

  for (const id of uniqueIds) {
    const current = profileMap.get(id) ?? { role: DEFAULT_ROLE, tenantId: null };
    const scopeTenantId = ctx.isSuperAdmin
      ? (requestedTenantId ?? current.tenantId ?? ctx.activeTenantId)
      : (requestedTenantId && assertTenantAccess(ctx, requestedTenantId)
          ? requestedTenantId
          : (ctx.activeTenantId ?? ctx.ownTenant.id));

    if (!ctx.isSuperAdmin && (!scopeTenantId || !assertTenantAccess(ctx, scopeTenantId))) {
      failed.push({ id, error: CROSS_TENANT_DENIED.error! });
      continue;
    }

    // Cabang cabut keanggotaan (wilayah tautan, bukan wilayah asal).
    if (scopeTenantId && current.tenantId !== scopeTenantId) {
      const membershipRole = await getMembershipRole(db, id, scopeTenantId);
      if (membershipRole === null) {
        failed.push({ id, error: CROSS_TENANT_DENIED.error! });
        continue;
      }
      if (id === ctx.user.id && membershipRole === "admin") {
        failed.push({ id, error: "Anda tidak dapat mencabut peran admin akun Anda sendiri." });
        continue;
      }
      unlinkTargets.push({ id, tenantId: scopeTenantId, isAdmin: membershipRole === "admin" });
      continue;
    }

    // Cabang hapus akun permanen (wilayah asal).
    if (id === ctx.user.id) {
      failed.push({ id, error: "Anda tidak dapat menghapus akun Anda sendiri." });
      continue;
    }
    if (!assertTenantAccess(ctx, current.tenantId)) {
      failed.push({ id, error: CROSS_TENANT_DENIED.error! });
      continue;
    }

    const adminTenantIds = await listAdminTenantIdsForUser(db, id);
    const tenantsToCheck =
      adminTenantIds.length > 0
        ? adminTenantIds
        : current.role === "admin" && current.tenantId
          ? [current.tenantId]
          : [];
    if (tenantsToCheck.length > 0) {
      adminDeleteTargets.push({ id, adminTenants: tenantsToCheck });
    } else {
      nonAdminDeleteTargets.push(id);
    }
  }

  const activeAdminsByTenant = new Map<string, Set<string>>();
  const ensureActiveAdmins = async (tenantId: string): Promise<Set<string>> => {
    let set = activeAdminsByTenant.get(tenantId);
    if (!set) {
      set = await getActiveAdminIds(db, tenantId);
      activeAdminsByTenant.set(tenantId, set);
    }
    return set;
  };

  // Proses pelepasan keanggotaan secara sekuensial agar pengecekan admin aktif terakhir bebas TOCTOU.
  for (const { id, tenantId, isAdmin } of unlinkTargets) {
    if (isAdmin) {
      const activeIds = await ensureActiveAdmins(tenantId);
      const hasOtherActive = activeIds.size > (activeIds.has(id) ? 1 : 0);
      if (!hasOtherActive) {
        failed.push({ id, error: "Tidak dapat mencabut admin terakhir yang aktif di wilayah ini." });
        continue;
      }
    }

    await db
      .from("hotel_room_occupants")
      .delete()
      .eq("profile_id", id)
      .eq("tenant_id", tenantId);

    const { error } = await db
      .from("user_tenant_memberships")
      .delete()
      .eq("user_id", id)
      .eq("tenant_id", tenantId);
    if (error) {
      console.error("bulkDeleteUsersAction unlink gagal:", id, error.code, error.message);
      failed.push({ id, error: "Gagal mencabut keanggotaan dari wilayah ini." });
    } else {
      if (isAdmin) {
        activeAdminsByTenant.get(tenantId)?.delete(id);
      }
      unlinkedIds.push(id);
    }
  }

  // Proses hapus akun admin secara sekuensial agar pengecekan admin aktif terakhir bebas TOCTOU.
  for (const { id, adminTenants } of adminDeleteTargets) {
    let blocked = false;
    for (const tid of adminTenants) {
      const activeIds = await ensureActiveAdmins(tid);
      const hasOtherActive = activeIds.size > (activeIds.has(id) ? 1 : 0);
      if (!hasOtherActive) {
        blocked = true;
        break;
      }
    }
    if (blocked) {
      failed.push({ id, error: "Tidak dapat menghapus admin terakhir yang aktif." });
      continue;
    }

    const { error } = await db.auth.admin.deleteUser(id);
    if (error) {
      console.error("bulkDeleteUsersAction hapus admin gagal:", id, error.code, error.message);
      failed.push({ id, error: mapAuthError(error) });
    } else {
      for (const set of activeAdminsByTenant.values()) {
        set.delete(id);
      }
      deletedIds.push(id);
    }
  }

  await runWithConcurrency(nonAdminDeleteTargets, BULK_DELETE_CONCURRENCY, async (id) => {
    const { error } = await db.auth.admin.deleteUser(id);
    if (error) {
      console.error("bulkDeleteUsersAction hapus user gagal:", id, error.code, error.message);
      failed.push({ id, error: mapAuthError(error) });
    } else {
      deletedIds.push(id);
    }
  });

  if (deletedIds.length + unlinkedIds.length > 0) {
    revalidatePath("/manajemen-user");
    revalidatePath("/kelola-daerah");
    revalidatePath("/dashboard");
    revalidatePath("/rekap-kehadiran");
    revalidatePath("/kelola-konten/kamar-hotel");
  }

  if (deletedIds.length + unlinkedIds.length === 0) {
    return {
      success: false,
      error: failed.length === 1 ? failed[0].error : "Semua akun terpilih gagal diproses.",
      deletedIds,
      unlinkedIds,
      failed,
    };
  }

  const parts: string[] = [];
  if (deletedIds.length > 0) parts.push(`${deletedIds.length} akun dihapus`);
  if (unlinkedIds.length > 0) parts.push(`${unlinkedIds.length} keanggotaan dilepas`);
  if (failed.length > 0) parts.push(`${failed.length} gagal`);

  return {
    success: true,
    message: `${parts.join(", ")}.`,
    deletedIds,
    unlinkedIds,
    failed,
  };
}
