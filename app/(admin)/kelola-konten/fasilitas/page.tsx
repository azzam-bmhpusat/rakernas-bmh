import { tenantHomePath } from "@/lib/tenant";
import { readAdminVenueShowcase } from "@/lib/content/server";
import { readEventSettings } from "@/lib/event-settings-server";
import { FacilityExploreManager } from "@/components/admin/facility-explore-manager";
import { requireAdminPage } from "../shared";

export const instant = false;

export default async function KelolaFasilitasPage() {
  const ctx = await requireAdminPage();
  const activeTenant = ctx.activeTenant ?? ctx.ownTenant;
  const [showcase, eventRes] = await Promise.all([
    readAdminVenueShowcase(activeTenant.id, activeTenant.isPusat),
    readEventSettings(activeTenant.id),
  ]);

  return (
    <FacilityExploreManager
      settings={showcase.settings}
      facilities={showcase.facilities}
      exploreItems={showcase.exploreItems}
      venueName={eventRes.settings.venueName}
      tenantName={activeTenant.nama}
      publicHref={`${tenantHomePath(activeTenant.slug)}#lokasi`}
      migrationMissing={showcase.migrationMissing}
    />
  );
}
