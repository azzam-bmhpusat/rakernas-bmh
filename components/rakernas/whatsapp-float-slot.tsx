import { getPanitiaUrlMap } from "@/lib/event-settings-server";
import { WhatsAppFloat } from "@/components/rakernas/whatsapp-float";

/** Server component: mengambil WhatsApp panitia (footer_url) tiap daerah; popup memilih sesuai halaman. */
export async function WhatsAppFloatSlot() {
  return <WhatsAppFloat hrefs={await getPanitiaUrlMap()} />;
}
