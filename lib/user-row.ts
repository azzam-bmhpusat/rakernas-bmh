import { ROLE_LABEL, type UserRole } from "@/lib/user-schema";
import { isProfileComplete, PROFILE_STATUS_LABEL, profileStatus } from "@/lib/profile-contact";
import { PUSAT_SLUG, type TenantInfo } from "@/lib/tenant";

/** Kolom profiles yang dimuat untuk Manajemen User (email & role ada di UserRow). */
export const USER_PROFILE_COLUMNS = [
  "nama",
  /** Nama dari akun Google (privat, migrasi 0018); dipakai bila `nama` belum diisi. */
  "nama_google",
  "perwakilan_daerah",
  "jabatan",
  "kategori",
  "ukuran_baju",
  "no_whatsapp",
  "rencana_kedatangan",
  "legacy_guest_id",
  "avatar_url",
  "updated_at",
] as const;

export type UserProfile = Record<(typeof USER_PROFILE_COLUMNS)[number], string | null>;

export const EMPTY_PROFILE: UserProfile = Object.fromEntries(
  USER_PROFILE_COLUMNS.map((c) => [c, null])
) as UserProfile;

/** Ringkasan keanggotaan wilayah untuk satu akun. */
export interface UserMembershipSummary {
  tenantId: string;
  tenantSlug: string;
  tenantNama: string;
  role: UserRole;
}

/** Satu baris pada tabel Manajemen User (gabungan auth.users + profiles + memberships). */
export interface UserRow {
  id: string;
  email: string;
  role: UserRole;
  /** Tenant wilayah yang sedang dilihat (opsional di mock unit test lama). */
  tenantId?: string;
  tenantSlug?: string;
  tenantNama?: string;
  /** Tenant asal (origin) akun di profiles.tenant_id. */
  primaryTenantId?: string;
  primaryTenantNama?: string;
  /** True bila akun ini adalah anggota tautan (bukan berasal dari tenant yang sedang dilihat). */
  isLinkedMember?: boolean;
  /** Daftar seluruh wilayah keanggotaan akun. */
  memberships?: UserMembershipSummary[];
  /** Data peserta dari tabel profiles; kolom kosong bernilai null. */
  profile: UserProfile;
  /** Nomor kamar hotel (hotel_room_occupants); null bila belum mendapat kamar. */
  kamar: string | null;
  /** true bila akun dinonaktifkan (diblokir) di Supabase Auth. */
  banned: boolean;
  lastSignInAt: string | null;
  createdAt: string;
}

export function formatUserDate(iso: string | null): string {
  if (!iso) return "Belum pernah";
  return new Date(iso).toLocaleString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Tanda "diblokir" Supabase: banned_until di masa depan. */
export function isBanned(bannedUntil: string | null | undefined, now = Date.now()): boolean {
  if (!bannedUntil) return false;
  const t = Date.parse(bannedUntil);
  return Number.isFinite(t) && t > now;
}

/** Filter status Manajemen User: semua, per role, atau akun nonaktif. */
export type UserStatusFilter = "all" | UserRole | "inactive";

/** Nilai filter jabatan: ALL_JABATAN, NO_JABATAN, atau teks jabatan. */
export const ALL_JABATAN = "all";
export const NO_JABATAN = "__none__";

/** Filter kelengkapan profil: semua user, profil lengkap, atau profil tidak lengkap. */
export const PROFIL_FILTERS = ["all", "lengkap", "tidak_lengkap"] as const;
export type ProfilFilter = (typeof PROFIL_FILTERS)[number];

export interface UserFilter {
  status: UserStatusFilter;
  jabatan: string;
  q: string;
  /** Default "all". */
  profil?: ProfilFilter;
  /** Filter tenantId (dipakai mode Semua Daerah). Default "all". */
  tenant?: string;
}

export interface ProfileCompletenessContext {
  tenants?: readonly Pick<TenantInfo, "id" | "isPusat">[];
  activeTenant?: Pick<TenantInfo, "isPusat"> | null;
}

/**
 * Menentukan apakah user dinilai memakai aturan kelengkapan profil akun daerah
 * (4 field: tanpa ukuran baju & rencana kedatangan) atau pusat (6 field).
 */
export function isUserDaerah(
  u: Pick<UserRow, "tenantId" | "tenantSlug">,
  context?: ProfileCompletenessContext
): boolean {
  if (context) {
    const t =
      (u.tenantId ? context.tenants?.find((x) => x.id === u.tenantId) : undefined) ??
      context.activeTenant;
    if (t) return !t.isPusat;
  }
  return Boolean(u.tenantSlug && u.tenantSlug !== PUSAT_SLUG);
}

/** Cek kelengkapan profil satu user sesuai aturan wilayahnya (pusat 6 field, daerah 4 field). */
export function isUserProfileComplete(
  u: Pick<UserRow, "profile" | "tenantId" | "tenantSlug">,
  context?: ProfileCompletenessContext
): boolean {
  return isProfileComplete(u.profile, { daerah: isUserDaerah(u, context) });
}

/** Field profil yang ikut dicari oleh kotak pencarian. */
const SEARCH_FIELDS = [
  "nama",
  "nama_google",
  "perwakilan_daerah",
  "jabatan",
  "kategori",
  "ukuran_baju",
  "no_whatsapp",
] as const satisfies readonly (keyof UserProfile)[];

type SearchableUser = Pick<
  UserRow,
  "email" | "role" | "banned" | "profile" | "kamar" | "tenantId" | "tenantSlug" | "tenantNama" | "primaryTenantNama" | "memberships"
>;

/** Cocokkan teks bebas ke email, peran, status, nomor kamar, dan data profil (tidak peka huruf besar/kecil). */
function matchesSearch(u: SearchableUser, needle: string): boolean {
  const haystack = [
    u.email,
    u.kamar ?? "",
    u.tenantNama ?? "",
    u.primaryTenantNama ?? "",
    ...(u.memberships?.map((m) => m.tenantNama) ?? []),
    ROLE_LABEL[u.role],
    u.banned ? "nonaktif" : "aktif",
    PROFILE_STATUS_LABEL[profileStatus(u.profile).status],
    ...SEARCH_FIELDS.map((f) => u.profile[f] ?? ""),
  ]
    .join("\n")
    .toLowerCase();
  if (haystack.includes(needle)) return true;
  // No. WA: "0812 345" atau "0812-345" tetap cocok dengan "0812345...".
  const digits = needle.replace(/\D/g, "");
  return digits.length >= 3 && /^[\d\s+().-]+$/.test(needle) && (u.profile.no_whatsapp ?? "").replace(/\D/g, "").includes(digits);
}

/** Filter yang sama dipakai tabel (client) dan ekspor Excel/PDF (server). */
export function filterUsers<T extends SearchableUser>(
  users: T[],
  { status, jabatan, q, profil = "all", tenant = "all" }: UserFilter,
  context?: ProfileCompletenessContext
): T[] {
  const needle = q.trim().toLowerCase();
  return users.filter((u) => {
    if (
      tenant !== "all" &&
      u.tenantId !== tenant &&
      !u.memberships?.some((m) => m.tenantId === tenant)
    ) {
      return false;
    }
    if (status === "inactive" ? !u.banned : status !== "all" && u.role !== status) return false;
    if (jabatan === NO_JABATAN ? u.profile.jabatan : jabatan !== ALL_JABATAN && u.profile.jabatan !== jabatan) return false;
    if (profil !== "all" && isUserProfileComplete(u, context) !== (profil === "lengkap")) return false;
    return !needle || matchesSearch(u, needle);
  });
}
