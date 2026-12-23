import type { SupabaseClient, User } from "@supabase/supabase-js";
import { nextParticipantEmail } from "./participant-email";
import type { UserRole } from "./user-schema";

/** Kolom peserta pada tabel profiles (bekas tabel guests). */
export interface ParticipantFields {
  nama: string;
  perwakilan_daerah: string;
  jabatan?: string | null;
  kategori?: string | null;
  ukuran_baju?: string | null;
  legacy_guest_id?: string | null;
  created_at?: string | null;
}

export type CreateParticipantResult =
  | { ok: true; id: string; email: string }
  | { ok: false; error: string; code?: "duplicate_person" | "email" | "profile" };

const MAX_EMAIL_ATTEMPTS = 50;

/** Password awal akun peserta bila PARTICIPANT_DEFAULT_PASSWORD tidak diatur. */
export const DEFAULT_PARTICIPANT_PASSWORD = "rakernas2027";

export function getParticipantPassword(): string {
  return process.env.PARTICIPANT_DEFAULT_PASSWORD || DEFAULT_PARTICIPANT_PASSWORD;
}

function emptyToNull<T extends string | null | undefined>(value: T): string | null {
  const v = typeof value === "string" ? value.trim() : value;
  return v ? (v as string) : null;
}

/** Baris profiles untuk peserta (nilai kosong menjadi null). */
export function participantRow(fields: ParticipantFields) {
  const row: Record<string, string | null> = {
    nama: fields.nama.trim(),
    perwakilan_daerah: fields.perwakilan_daerah.trim(),
    jabatan: emptyToNull(fields.jabatan),
    kategori: emptyToNull(fields.kategori) ?? "daerah",
    ukuran_baju: emptyToNull(fields.ukuran_baju),
    legacy_guest_id: emptyToNull(fields.legacy_guest_id),
  };
  const createdAt = emptyToNull(fields.created_at);
  if (createdAt) row.created_at = createdAt;
  return row;
}

/**
 * Membuat akun Supabase Auth (email terkonfirmasi) + mengisi profil peserta, role `peserta`.
 * Email: `email` bila diberikan, jika tidak dari nama depan; bila sudah dipakai, nomor berurutan dicoba.
 * Bila pengisian profil gagal, akun yang baru dibuat dihapus kembali (tanpa akun setengah jadi).
 * `db` HARUS klien service role.
 */
export async function createParticipantAccount(
  db: SupabaseClient,
  input: { fields: ParticipantFields; password: string; email?: string; role?: UserRole }
): Promise<CreateParticipantResult> {
  const taken = new Set<string>();
  let email = (input.email ?? nextParticipantEmail(input.fields.nama, taken)).toLowerCase();
  let created: { id: string } | null = null;

  for (let attempt = 0; attempt < MAX_EMAIL_ATTEMPTS && !created; attempt += 1) {
    const { data, error } = await db.auth.admin.createUser({
      email,
      password: input.password,
      email_confirm: true,
    });
    if (!error && data?.user) {
      created = { id: data.user.id };
      break;
    }
    const exists = error && (error.code === "email_exists" || error.code === "user_already_exists" || /already|registered/i.test(error.message));
    if (!exists) return { ok: false, error: error?.message ?? "Gagal membuat akun.", code: "email" };
    taken.add(email);
    email = nextParticipantEmail(input.fields.nama, taken);
  }
  if (!created) return { ok: false, error: "Tidak menemukan email yang tersedia.", code: "email" };

  // Trigger database sudah membuat baris profil (role peserta); lengkapi dengan data peserta.
  const { error: profileError } = await db
    .from("profiles")
    .upsert({ id: created.id, email, role: input.role ?? "peserta", ...participantRow(input.fields) }, { onConflict: "id" });
  if (profileError) {
    await db.auth.admin.deleteUser(created.id);
    return profileError.code === "23505"
      ? { ok: false, error: "Peserta dengan nama dan perwakilan yang sama sudah ada.", code: "duplicate_person" }
      : { ok: false, error: profileError.message, code: "profile" };
  }
  return { ok: true, id: created.id, email };
}

// Hanya dipakai di server. Metadata Auth menyimpan status saja.
export const RAKERWIL_PASSWORD = "rakerwil2027";
const RAKERWIL_DEFAULT = "default-2027";

export function regionalPasswordMetadata(password: string) {
  return { rakerwil_password: password === RAKERWIL_PASSWORD ? RAKERWIL_DEFAULT : "custom" };
}

export function resolveInitialPassword(password: string, role: UserRole, isPusat: boolean) {
  if (isPusat || role !== "peserta") return password;
  // Berkas impor lama bisa masih mencantumkan kata sandi bawaan Rakernas.
  return password === "" || password === DEFAULT_PARTICIPANT_PASSWORD ? RAKERWIL_PASSWORD : password;
}

/** Profil dan tenant sudah disaring pada saat penyimpanan. Jangan percaya user_metadata atau data dari browser. */
export function usesRakerwilDefault(user: User, tenantId: string) {
  return user.app_metadata?.tenant_id === tenantId &&
    user.app_metadata?.rakerwil_password === RAKERWIL_DEFAULT;
}

/** Data hasil verifikasi admin. Waktu Auth harus masih sama saat pembaruan dijalankan. */
export interface VerifiedRegionalAccount {
  id: string;
  tenantId: string;
  authUpdatedAt: string;
  verifiedOldDefault: true;
}

export async function migrateVerifiedRegionalAccount(
  db: SupabaseClient,
  verified: VerifiedRegionalAccount,
  apply: boolean
): Promise<"skipped" | "eligible" | "updated" | "failed"> {
  if (verified.verifiedOldDefault !== true || !verified.authUpdatedAt) return "skipped";
  const { id, tenantId } = verified;
  const { data: profile, error } = await db
    .from("profiles")
    .select("id, tenants!profiles_tenant_id_fkey!inner(is_pusat)")
    .eq("id", id)
    .eq("role", "peserta")
    .eq("tenant_id", tenantId)
    .eq("tenants.is_pusat", false)
    .eq("tenants.is_active", true)
    .maybeSingle();
  if (error) return "failed";
  if (!profile) return "skipped";

  const { data, error: lookupError } = await db.auth.admin.getUserById(id);
  if (lookupError || !data.user) return "failed";
  const user = data.user;
  if (
    user.id !== id || user.updated_at !== verified.authUpdatedAt ||
    user.app_metadata.tenant_id !== tenantId || user.app_metadata.rakerwil_password != null ||
    (user.banned_until && Date.parse(user.banned_until) > Date.now())
  ) return "skipped";
  if (!apply) return "eligible";

  const result = await db.auth.admin.updateUserById(id, {
    password: RAKERWIL_PASSWORD,
    app_metadata: regionalPasswordMetadata(RAKERWIL_PASSWORD),
  });
  return !result.error && result.data.user && usesRakerwilDefault(result.data.user, tenantId)
    ? "updated"
    : "failed";
}
