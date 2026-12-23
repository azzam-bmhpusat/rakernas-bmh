import "server-only";
import type { User } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { DEFAULT_ROLE, toUserRole } from "@/lib/user-schema";
import {
  EMPTY_PROFILE,
  isBanned,
  USER_PROFILE_COLUMNS,
  type UserMembershipSummary,
  type UserProfile,
  type UserRow,
} from "@/lib/user-row";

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

interface RawMembershipRow {
  user_id: string;
  tenant_id: string;
  role: string;
  tenants: { slug?: string; nama?: string } | { slug?: string; nama?: string }[] | null;
}

/**
 * Akun (auth.users + profiles + user_tenant_memberships) untuk Manajemen User, terbaru dulu.
 * Memakai service role, jadi pemanggil WAJIB sudah memastikan sesi admin. Mengembalikan null bila gagal dimuat.
 * Jika `tenantId` diberikan, mengembalikan akun yang menjadi anggota tenant tsb (termasuk akun tautan)
 * dengan peran & kamar khusus tenant tsb. Jika `tenantId` kosong (All Scope), mengembalikan 1 baris unik per akun.
 */
export async function loadUsers(options?: { tenantId?: string | null }): Promise<UserRow[] | null> {
  try {
    const db = createAdminClient();
    const tenantId = options?.tenantId ?? null;

    let occupantsQuery = db.from("hotel_room_occupants").select("profile_id, tenant_id, hotel_rooms(nomor)");
    if (tenantId) {
      occupantsQuery = occupantsQuery.eq("tenant_id", tenantId);
    }

    const [authUsers, profilesRes, occupantsRes, membershipsRes] = await Promise.all([
      listAllAuthUsers(),
      db
        .from("profiles")
        .select(["id", "role", "tenant_id", "tenants!profiles_tenant_id_fkey(slug, nama)", ...USER_PROFILE_COLUMNS].join(", ")),
      occupantsQuery,
      db.from("user_tenant_memberships").select("user_id, tenant_id, role, tenants(slug, nama)"),
    ]);

    if (!authUsers || profilesRes.error || occupantsRes.error) {
      console.error(
        "Gagal memuat pengguna:",
        profilesRes.error?.message,
        occupantsRes.error?.message
      );
      return null;
    }

    const membershipsByUser = new Map<string, UserMembershipSummary[]>();
    if (!membershipsRes.error && Array.isArray(membershipsRes.data)) {
      for (const m of membershipsRes.data as unknown as RawMembershipRow[]) {
        const tenant = Array.isArray(m.tenants) ? m.tenants[0] : m.tenants;
        if (!tenant?.slug || !tenant?.nama) continue;
        const list = membershipsByUser.get(m.user_id) ?? [];
        list.push({
          tenantId: m.tenant_id,
          tenantSlug: tenant.slug,
          tenantNama: tenant.nama,
          role: toUserRole(m.role),
        });
        membershipsByUser.set(m.user_id, list);
      }
    }

    // Jika tenantId diberikan, satu user paling banyak satu kamar di tenant tsb.
    // Di mode All Scope, ambil kamar pertama yang ditemukan.
    const kamarByProfile = new Map<string, string>();
    for (const o of (occupantsRes.data ?? []) as unknown as {
      profile_id: string;
      hotel_rooms: { nomor: string } | { nomor: string }[] | null;
    }[]) {
      const room = Array.isArray(o.hotel_rooms) ? o.hotel_rooms[0] : o.hotel_rooms;
      if (room?.nomor && !kamarByProfile.has(o.profile_id)) {
        kamarByProfile.set(o.profile_id, room.nomor);
      }
    }

    const rows = (profilesRes.data ?? []) as unknown as Record<string, unknown>[];
    const profiles = new Map(
      rows.map((p) => {
        const rawTenant = p.tenants as { slug?: string; nama?: string } | { slug?: string; nama?: string }[] | null;
        const tenant = Array.isArray(rawTenant) ? rawTenant[0] : rawTenant;
        const uid = p.id as string;
        const primaryTenantId = (p.tenant_id as string | undefined) ?? undefined;
        const primaryTenantSlug = tenant?.slug;
        const primaryTenantNama = tenant?.nama;
        const fallbackMemberships: UserMembershipSummary[] =
          primaryTenantId && primaryTenantSlug && primaryTenantNama
            ? [
                {
                  tenantId: primaryTenantId,
                  tenantSlug: primaryTenantSlug,
                  tenantNama: primaryTenantNama,
                  role: toUserRole(p.role),
                },
              ]
            : [];
        const userMemberships = membershipsByUser.get(uid) ?? fallbackMemberships;
        userMemberships.sort((a, b) => {
          if (a.tenantId === primaryTenantId) return -1;
          if (b.tenantId === primaryTenantId) return 1;
          return a.tenantNama.localeCompare(b.tenantNama, "id");
        });

        return [
          uid,
          {
            role: toUserRole(p.role),
            primaryTenantId,
            primaryTenantSlug,
            primaryTenantNama,
            memberships: userMemberships,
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

    const hasMembershipTable = !membershipsRes.error && Array.isArray(membershipsRes.data);

    return authUsers
      .filter((u) => {
        if (!tenantId) return true;
        const entry = profiles.get(u.id);
        if (!entry) return false;
        if (hasMembershipTable) {
          return entry.memberships.some((m) => m.tenantId === tenantId);
        }
        return entry.primaryTenantId === tenantId;
      })
      .map<UserRow>((u) => {
        const entry = profiles.get(u.id);
        const scopedMembership = tenantId
          ? entry?.memberships.find((m) => m.tenantId === tenantId)
          : undefined;
        const effectiveRole = scopedMembership?.role ?? entry?.role ?? DEFAULT_ROLE;
        const effectiveTenantId = scopedMembership?.tenantId ?? entry?.primaryTenantId;
        const effectiveTenantSlug = scopedMembership?.tenantSlug ?? entry?.primaryTenantSlug;
        const effectiveTenantNama = scopedMembership?.tenantNama ?? entry?.primaryTenantNama;
        const isLinkedMember = Boolean(
          tenantId && entry?.primaryTenantId && entry.primaryTenantId !== tenantId
        );

        return {
          id: u.id,
          email: u.email ?? "(tanpa email)",
          role: effectiveRole,
          tenantId: effectiveTenantId,
          tenantSlug: effectiveTenantSlug,
          tenantNama: effectiveTenantNama,
          primaryTenantId: entry?.primaryTenantId,
          primaryTenantNama: entry?.primaryTenantNama,
          isLinkedMember,
          memberships: entry?.memberships ?? [],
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
