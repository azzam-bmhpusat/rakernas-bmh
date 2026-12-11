import "server-only";
import type { User } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { DEFAULT_ROLE, toUserRole } from "@/lib/user-schema";
import { EMPTY_PROFILE, isBanned, USER_PROFILE_COLUMNS, type UserProfile, type UserRow } from "@/lib/user-row";

const AUTH_PAGE_SIZE = 1000;

async function listAllAuthUsers(): Promise<User[] | null> {
  const db = createAdminClient();
  const users: User[] = [];
  for (let page = 1; ; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: AUTH_PAGE_SIZE });
    if (error) {
      console.error("Gagal memuat auth.users:", error.message);
      return null;
    }
    const batch = data?.users ?? [];
    users.push(...batch);
    if (batch.length < AUTH_PAGE_SIZE) return users;
  }
}

/**
 * Akun (auth.users + profiles) untuk Manajemen User, terbaru dulu. Memakai service role,
 * jadi pemanggil WAJIB sudah memastikan sesi admin. Mengembalikan null bila gagal dimuat.
 * Jika `tenantId` diberikan, hanya akun pada tenant tersebut yang dikembalikan.
 */
export async function loadUsers(options?: { tenantId?: string | null }): Promise<UserRow[] | null> {
  try {
    const db = createAdminClient();
    const tenantId = options?.tenantId ?? null;

    let profilesQuery = db
      .from("profiles")
      .select(["id", "role", "tenant_id", "tenants(slug, nama)", ...USER_PROFILE_COLUMNS].join(", "));
    if (tenantId) {
      profilesQuery = profilesQuery.eq("tenant_id", tenantId);
    }

    const [authUsers, profilesRes, occupantsRes] = await Promise.all([
      listAllAuthUsers(),
      profilesQuery,
      db.from("hotel_room_occupants").select("profile_id, hotel_rooms(nomor)"),
    ]);

    if (!authUsers || profilesRes.error || occupantsRes.error) {
      console.error(
        "Gagal memuat pengguna:",
        profilesRes.error?.message,
        occupantsRes.error?.message
      );
      return null;
    }

    // profile_id unik di hotel_room_occupants: satu user paling banyak satu kamar.
    const kamarByProfile = new Map<string, string>();
    for (const o of (occupantsRes.data ?? []) as unknown as {
      profile_id: string;
      hotel_rooms: { nomor: string } | { nomor: string }[] | null;
    }[]) {
      const room = Array.isArray(o.hotel_rooms) ? o.hotel_rooms[0] : o.hotel_rooms;
      if (room?.nomor) kamarByProfile.set(o.profile_id, room.nomor);
    }

    const rows = (profilesRes.data ?? []) as unknown as Record<string, unknown>[];
    const profiles = new Map(
      rows.map((p) => {
        const rawTenant = p.tenants as { slug?: string; nama?: string } | { slug?: string; nama?: string }[] | null;
        const tenant = Array.isArray(rawTenant) ? rawTenant[0] : rawTenant;
        return [
          p.id as string,
          {
            role: toUserRole(p.role),
            tenantId: (p.tenant_id as string | undefined) ?? undefined,
            tenantSlug: tenant?.slug,
            tenantNama: tenant?.nama,
            profile: Object.fromEntries(
              USER_PROFILE_COLUMNS.map((c) => {
                const v = p[c];
                return [c, typeof v === "string" && v.trim() ? v.trim() : null];
              })
            ) as UserProfile,
          },
        ];
      })
    );

    return authUsers
      .filter((u) => !tenantId || profiles.has(u.id))
      .map<UserRow>((u) => {
        const entry = profiles.get(u.id);
        return {
          id: u.id,
          email: u.email ?? "(tanpa email)",
          role: entry?.role ?? DEFAULT_ROLE,
          tenantId: entry?.tenantId,
          tenantSlug: entry?.tenantSlug,
          tenantNama: entry?.tenantNama,
          profile: entry?.profile ?? EMPTY_PROFILE,
          kamar: kamarByProfile.get(u.id) ?? null,
          banned: isBanned(u.banned_until),
          lastSignInAt: u.last_sign_in_at ?? null,
          createdAt: u.created_at,
        };
      })
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch (error) {
    console.error("Gagal memuat pengguna:", error);
    return null;
  }
}
