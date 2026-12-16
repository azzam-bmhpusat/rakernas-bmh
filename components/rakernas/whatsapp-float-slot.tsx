import { getPanitiaUrlMap } from "@/lib/event-settings-server";
import { getMyTenantSlug } from "@/lib/tenant-session";
import { WhatsAppFloat } from "@/components/rakernas/whatsapp-float";

/** Server component: mengambil WhatsApp panitia (footer_url) tiap daerah; popup memilih sesuai halaman/tenant user. */
export async function WhatsAppFloatSlot() {
  const [hrefs, fallbackSlug] = await Promise.all([getPanitiaUrlMap(), getMyTenantSlug()]);
  return <WhatsAppFloat hrefs={hrefs} fallbackSlug={fallbackSlug} />;
}
