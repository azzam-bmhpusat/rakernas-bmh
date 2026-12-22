import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPusatTenant } from "@/lib/tenant-server";
import type { PanitiaUrlMap } from "@/lib/panitia-url";
import { DEFAULT_EVENT_SETTINGS, EVENT_SETTINGS_CACHE_TAG, PANITIA_CACHE_TAG, eventSettingsTag, type EventSettings } from "@/lib/event-settings";
import { eventImageUrls } from "@/lib/event-images";
import { eventSettingsFromRow } from "@/lib/event-settings-validation";

export const EVENT_SETTINGS_COLUMNS = "tenant_id,logo_id,whatsapp_photo_id,event_name,venue_name,venue_address,maps_url,latitude,longitude,starts_at,end_date,ends_at,footer_url,updated_at";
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
    if (settings && data) return { settings: { ...settings, ...eventImageUrls(data) }, error: null };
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
  if (error || !data) return DEFAULT_EVENT_SETTINGS;
  return { ...(eventSettingsFromRow(data) ?? DEFAULT_EVENT_SETTINGS), ...eventImageUrls(data) };
}

export async function getEventSettings(tenantId?: string): Promise<EventSettings> {
  const resolvedId = tenantId ?? (await getPusatTenant()).id;
  return getCachedEventSettings(resolvedId);
}

/** Satu entri per tenant agar navbar, foto, dan tujuan tombol selalu sesuai. */
export async function getPanitiaUrlMap(): Promise<PanitiaUrlMap> {
  "use cache";
  cacheTag(EVENT_SETTINGS_CACHE_TAG, PANITIA_CACHE_TAG);
  cacheLife({ stale: 60, revalidate: 60, expire: 300 });
  const map: PanitiaUrlMap = { pusat: { href: DEFAULT_EVENT_SETTINGS.footerUrl } };
  const { data } = await createAdminClient()
    .from("event_settings")
    .select("tenant_id, logo_id, whatsapp_photo_id, footer_url, tenants!inner(slug, is_active, is_pusat)")
    .eq("tenants.is_active", true);
  for (const row of data ?? []) {
    const tenant = Array.isArray(row.tenants) ? row.tenants[0] : row.tenants;
    if (!tenant) continue;
    map[tenant.slug] = {
      href: row.footer_url || DEFAULT_EVENT_SETTINGS.footerUrl,
      ...eventImageUrls({ ...row, logo_id: tenant.is_pusat ? null : row.logo_id }),
    };
  }
  return map;
}
