import { tenantHomePath } from "@/lib/tenant";
import { readAdminDresscode } from "@/lib/content/server";
import { DresscodeManager } from "@/components/admin/dresscode-manager";
import { requireAdminPage } from "../shared";

export const instant = false;

export default async function KelolaDresscodePage() {
  const ctx = await requireAdminPage();
  const activeTenant = ctx.activeTenant ?? ctx.ownTenant;
  const data = await readAdminDresscode(activeTenant.id, activeTenant.isPusat);

  return (
    <DresscodeManager
      rows={data.rows}
      initialNote={data.settings.dresscodeNote}
      tenantName={activeTenant.nama}
      publicHref={`${tenantHomePath(activeTenant.slug)}#dresscode`}
      migrationMissing={data.migrationMissing}
    />
  );
}
