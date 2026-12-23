import { z } from "zod";

/** Sama dengan enum public.app_role. Role default akun baru adalah 'peserta'; 'user' dipertahankan (lama). */
export const USER_ROLES = ["admin", "direksi_pengurus", "pengawas_pembina", "tamu_undangan", "pengisi_acara", "peserta", "user"] as const;
export type UserRole = (typeof USER_ROLES)[number];
export const DAERAH_ROLES = ["admin", "peserta"] as const;
export type DaerahRole = (typeof DAERAH_ROLES)[number];
export const DEFAULT_ROLE: UserRole = "peserta";

export const ROLE_LABEL: Record<UserRole, string> = {
  admin: "Admin",
  direksi_pengurus: "Direksi & Pengurus",
  pengawas_pembina: "Pengawas & Pembina",
  tamu_undangan: "Tamu Undangan",
  pengisi_acara: "Pengisi Acara",
  peserta: "Peserta",
  user: "User",
};

/** Daftar role yang valid untuk tenant (Pusat = 7 role; Daerah = admin & peserta saja). */
export function allowedRolesForTenant(isPusat: boolean): readonly UserRole[] {
  return isPusat ? USER_ROLES : DAERAH_ROLES;
}

/** Cek apakah role diizinkan pada tenant tsb. */
export function isRoleAllowedForTenant(role: UserRole, isPusat: boolean): boolean {
  return isPusat || role === "admin" || role === "peserta";
}

/** Direksi & Pengurus, Pengawas & Pembina, Tamu Undangan & Pengisi Acara: semua halaman situs tanpa syarat profil (bukan dashboard admin). */
export function hasSiteWideAccess(role: UserRole): boolean {
  return role === "direksi_pengurus" || role === "pengawas_pembina" || role === "tamu_undangan" || role === "pengisi_acara";
}

/** Nilai role dari database -> UserRole (nilai tak dikenal dianggap role default). */
export function toUserRole(value: unknown): UserRole {
  return (USER_ROLES as readonly unknown[]).includes(value) ? (value as UserRole) : DEFAULT_ROLE;
}

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Email wajib diisi")
  .max(254, "Email terlalu panjang")
  .pipe(z.email("Format email tidak valid"));

export const passwordSchema = z
  .string()
  .min(8, "Kata sandi minimal 8 karakter")
  .max(72, "Kata sandi maksimal 72 karakter");

export const roleSchema = z.enum(USER_ROLES, { error: "Peran tidak valid" });

export const userIdSchema = z.string().uuid("ID pengguna tidak valid");

export const createUserSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  role: roleSchema,
  tenantId: userIdSchema.optional(),
});

export const updateUserSchema = z
  .object({
    email: emailSchema.optional(),
    role: roleSchema.optional(),
    password: passwordSchema.optional(),
  })
  .refine((v) => v.email !== undefined || v.role !== undefined || v.password !== undefined, {
    message: "Tidak ada perubahan yang dikirim",
  });

export type CreateUserInput = z.input<typeof createUserSchema>;
export type UpdateUserInput = z.input<typeof updateUserSchema>;

export const BULK_DELETE_MAX_IDS = 500;
export const BULK_DELETE_CONFIRM_THRESHOLD = 10;
export const BULK_DELETE_CONFIRM_PHRASE = "HAPUS";

export const bulkDeleteUsersSchema = z
  .object({
    ids: z
      .array(userIdSchema)
      .min(1, "Pilih minimal satu pengguna.")
      .max(BULK_DELETE_MAX_IDS, `Maksimal ${BULK_DELETE_MAX_IDS} pengguna dalam satu penghapusan massal.`),
    confirmPhrase: z.string().optional(),
    tenantId: userIdSchema.optional(),
  })
  .superRefine((val, ctx) => {
    const uniqueCount = new Set(val.ids).size;
    if (
      uniqueCount >= BULK_DELETE_CONFIRM_THRESHOLD &&
      val.confirmPhrase?.trim() !== BULK_DELETE_CONFIRM_PHRASE
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["confirmPhrase"],
        message: `Ketik ${BULK_DELETE_CONFIRM_PHRASE} untuk mengonfirmasi penghapusan ${uniqueCount} pengguna.`,
      });
    }
  });

export type BulkDeleteUsersInput = z.input<typeof bulkDeleteUsersSchema>;

/** Membuat kata sandi acak (tanpa karakter yang mudah tertukar) untuk dibagikan admin ke pengguna baru. */
export function generatePassword(length = 14): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const bytes = new Uint32Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (n) => alphabet[n % alphabet.length]).join("");
}
