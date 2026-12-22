import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPusatTenant } from "@/lib/tenant-server";
import type { PanitiaUrlMap } from "@/lib/panitia-url";
import { DEFAULT_EVENT_SETTINGS, EVENT_SETTINGS_CACHE_TAG, eventSettingsTag, type EventSettings } from "@/lib/event-settings";
import { eventSettingsFromRow } from "@/lib/event-settings-validation";

export const EVENT_SETTINGS_COLUMNS = "event_name,venue_name,venue_address,maps_url,latitude,longitude,starts_at,end_date,ends_at,footer_url,updated_at";
export const SETTINGS_LOAD_ERROR = "Pengaturan acara belum dapat dimuat. Pastikan migrasi pengaturan acara telah diterapkan, lalu muat ulang halaman.";

export async function readEventSettings(tenantId?: string): Promise<{ settings: EventSettings; error: string | null }> {
  try {
    let query = createPublicServerClient().from("event_settings").select(EVENT_SETTINGS_COLUMNS);
    if (tenantId) {
      query = query.eq("tenant_id", tenantId);
    } else {
      const pusat = await getPusatTenant();
      query = query.eq("tenant_id", pusat.id);
    }
    const { data, error } = await query.maybeSingle();
    const settings = !error && data ? eventSettingsFromRow(data) : null;
    if (settings) return { settings, error: null };
  } catch { /* Beranda tetap tersedia ketika database tidak dapat dihubungi. */ }
  return { settings: DEFAULT_EVENT_SETTINGS, error: SETTINGS_LOAD_ERROR };
}

async function getCachedEventSettings(tenantId: string): Promise<EventSettings> {
  "use cache";
  cacheTag(EVENT_SETTINGS_CACHE_TAG, eventSettingsTag(tenantId));
  cacheLife({ stale: 60, revalidate: 60, expire: 300 });
  const { data, error } = await createAdminClient()
    .from("event_settings")
    .select(EVENT_SETTINGS_COLUMNS)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  return (!error && data ? eventSettingsFromRow(data) : null) ?? DEFAULT_EVENT_SETTINGS;
}

export async function getEventSettings(tenantId?: string): Promise<EventSettings> {
  const resolvedId = tenantId ?? (await getPusatTenant()).id;
  return getCachedEventSettings(resolvedId);
}

/** WhatsApp panitia semua daerah aktif (slug -> URL), untuk navbar dan popup WhatsApp yang dipakai bersama. */
export async function getPanitiaUrlMap(): Promise<PanitiaUrlMap> {
  "use cache";
  cacheTag(EVENT_SETTINGS_CACHE_TAG);
  cacheLife({ stale: 60, revalidate: 60, expire: 300 });
  const map: PanitiaUrlMap = { pusat: DEFAULT_EVENT_SETTINGS.footerUrl };
  const { data } = await createAdminClient()
    .from("event_settings")
    .select("footer_url, tenants!inner(slug, is_active)")
    .eq("tenants.is_active", true);
  for (const row of (data ?? []) as unknown as { footer_url: string | null; tenants: { slug: string } | { slug: string }[] }[]) {
    const tenant = Array.isArray(row.tenants) ? row.tenants[0] : row.tenants;
    if (tenant && row.footer_url) map[tenant.slug] = row.footer_url;
  }
  return map;
}
