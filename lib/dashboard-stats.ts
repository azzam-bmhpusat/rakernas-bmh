import "server-only";
import type { AdminContext } from "@/lib/auth/admin-context";
import { resolveSessionHari } from "@/lib/attendance-export";
import type { BentoKey } from "@/lib/dashboard-menu";
import { createAdminClient } from "@/lib/supabase/admin";

export interface BentoStat {
  value: number | string;
  caption: string;
  chart?: {
    /** Batang mendatar (banyak kategori dengan nama panjang). */
    horizontal?: boolean;
    data: { label: string; name: string; value: number }[];
    empty: string;
  };
  recent?: { id: string; title: string; meta: string }[];
}

export type BentoLoader = () => Promise<BentoStat>;

type QueryError = { message: string } | null;

function unwrap<T extends { error: QueryError }>(res: T): T {
  if (res.error) throw new Error(res.error.message);
  return res;
}

const jam = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

/**
 * Loader statistik per kotak. Service role: pemanggil WAJIB sudah punya `ctx` admin terverifikasi.
 * Cakupan mengikuti halaman tujuan: rekap, user, monitoring, dan daerah boleh nasional;
 * menu lain jatuh ke tenant aktif atau tenant asal (Pusat) saat mode "Semua Daerah".
 */
export function dashboardLoaders(ctx: AdminContext): Partial<Record<BentoKey, BentoLoader>> {
  const db = createAdminClient();
  const scopeId = ctx.activeTenantId; // null = semua daerah
  const tenantId = (ctx.activeTenant ?? ctx.ownTenant).id;

  const head = (table: string, tid: string | null) => {
    const query = db.from(table).select("id", { count: "exact", head: true });
    return tid ? query.eq("tenant_id", tid) : query;
  };
  const count = async (query: PromiseLike<{ count: number | null; error: QueryError }>) =>
    unwrap(await query).count ?? 0;
  const total = (table: string) => count(head(table, tenantId));

  const sessionsOf = async (tid: string | null) => {
    let query = db.from("sessions").select("id, nama, hari, is_active").order("hari").order("id");
    if (tid) query = query.eq("tenant_id", tid);
    return (unwrap(await query).data ?? []).map((s) => ({
      id: s.id as number,
      nama: (s.nama as string | null) ?? `Sesi ${s.id}`,
      hari: resolveSessionHari({ id: s.id as number, hari: s.hari as number | null }),
      aktif: s.is_active !== false,
    }));
  };

  /** Satu tenant: batang per sesi. Semua daerah: batang per hari (label sesi berulang tiap daerah). */
  const sessionChart = async () => {
    const sessions = await sessionsOf(scopeId);
    const groups = new Map<string, { label: string; name: string; ids: number[] }>();
    const order = new Map<number, number>();
    for (const s of sessions) {
      const nth = (order.get(s.hari) ?? 0) + 1;
      order.set(s.hari, nth);
      const label = scopeId ? `H${s.hari}-S${nth}` : `Hari ${s.hari}`;
      const group = groups.get(label) ?? {
        label,
        name: scopeId ? `Hari ${s.hari}: ${s.nama}` : `Hari ${s.hari}, semua daerah`,
        ids: [],
      };
      group.ids.push(s.id);
      groups.set(label, group);
    }
    return Promise.all(
      [...groups.values()].map(async ({ label, name, ids }) => ({
        label,
        name,
        value: await count(head("attendances", scopeId).in("session_id", ids)),
      })),
    );
  };

  return {
    rekap: async () => {
      let recentQuery = db
        .from("attendances")
        .select("id, nama, perwakilan_daerah, checked_in_at")
        .order("checked_in_at", { ascending: false })
        .limit(5);
      if (scopeId) recentQuery = recentQuery.eq("tenant_id", scopeId);

      const [all, walkIn, recent, data] = await Promise.all([
        count(head("attendances", scopeId)),
        count(head("attendances", scopeId).eq("is_walk_in", true)),
        recentQuery,
        sessionChart(),
      ]);

      return {
        value: all,
        caption: `${all - walkIn} terdaftar, ${walkIn} walk-in`,
        chart: { data: all > 0 ? data : [], empty: "Belum ada presensi untuk digrafikkan." },
        recent: (unwrap(recent).data ?? []).map((a) => ({
          id: String(a.id),
          title: a.nama as string,
          meta: [a.perwakilan_daerah, jam.format(new Date(a.checked_in_at as string))]
            .filter(Boolean)
            .join(" • "),
        })),
      };
    },

    monitoring: async () => {
      const rows = await Promise.all(
        ctx.allTenants.map(async (t) => ({
          label: t.nama,
          name: t.nama,
          value: await count(head("attendances", t.id)),
        })),
      );
      const daerah = ctx.allTenants.filter((t) => !t.isPusat).length;
      return {
        value: ctx.allTenants.length,
        caption: `wilayah dipantau: Pusat dan ${daerah} daerah`,
        chart: {
          horizontal: true,
          data: rows.some((r) => r.value > 0) ? rows.sort((a, b) => b.value - a.value) : [],
          empty: "Belum ada presensi di wilayah mana pun.",
        },
      };
    },

    sesi: async () => {
      const sessions = await sessionsOf(tenantId);
      const aktif = sessions.filter((s) => s.aktif);
      return {
        value: `${aktif.length}/${sessions.length}`,
        caption: aktif[0]
          ? `Sesi aktif: ${aktif[0].nama}`
          : sessions.length
            ? "Tidak ada sesi aktif"
            : "Belum ada sesi",
      };
    },

    users: async () => {
      if (scopeId) {
        const akun = await count(head("profiles", scopeId));
        return { value: akun, caption: akun ? "akun terdaftar" : "Belum ada akun" };
      }
      // Semua daerah: halaman Manajemen User menghitung auth.users, termasuk yang belum berprofil.
      const { data, error } = await db.auth.admin.listUsers({ page: 1, perPage: 1 });
      if (error || !("total" in data)) throw new Error(error?.message ?? "Total akun tidak tersedia");
      return { value: data.total, caption: "akun terdaftar di semua wilayah" };
    },

    scan: async () => {
      const aktif = (await sessionsOf(tenantId)).find((s) => s.aktif);
      if (!aktif) return { value: 0, caption: "Tidak ada sesi aktif untuk dipindai" };
      const hadir = await count(head("attendances", tenantId).eq("session_id", aktif.id));
      return { value: hadir, caption: "hadir di sesi aktif" };
    },

    galeri: async () => {
      const [album, foto] = await Promise.all([total("gallery_albums"), total("gallery_contributions")]);
      return { value: album, caption: `album, ${foto} foto kontributor` };
    },

    materi: async () => {
      const n = await total("presentation_materials");
      return { value: n, caption: n ? "materi presentasi" : "Belum ada materi" };
    },

    notula: async () => {
      const [all, final] = await Promise.all([
        total("meeting_minutes"),
        count(head("meeting_minutes", tenantId).eq("status", "Final")),
      ]);
      return { value: all, caption: all ? `notula, ${final} sudah final` : "Belum ada notula" };
    },

    hotel: async () => {
      const [kamar, penghuni] = await Promise.all([
        total("hotel_rooms"),
        count(
          db
            .from("hotel_room_occupants")
            .select("profile_id, hotel_rooms!inner(tenant_id)", { count: "exact", head: true })
            .eq("hotel_rooms.tenant_id", tenantId),
        ),
      ]);
      return { value: kamar, caption: `kamar, ${penghuni} penghuni` };
    },

    rundown: async () => {
      const [agenda, hari] = await Promise.all([total("rundown_items"), total("rundown_days")]);
      return { value: agenda, caption: `agenda dalam ${hari} hari` };
    },

    dresscode: async () => {
      const n = await total("dresscode_items");
      return { value: n, caption: n ? "item busana" : "Belum ada dress code" };
    },

    fasilitas: async () => {
      const [fasilitas, jelajah] = await Promise.all([total("facility_items"), total("explore_items")]);
      return { value: fasilitas, caption: `fasilitas, ${jelajah} tempat jelajah` };
    },

    daerah: async () => {
      const admin = await count(head("profiles", null).eq("role", "admin"));
      return {
        value: ctx.allTenants.filter((t) => !t.isPusat).length,
        caption: `daerah, ${admin} akun admin`,
      };
    },
  };
}
