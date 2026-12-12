import { readAdminRundown } from "@/lib/content/server";
import { tenantHomePath } from "@/lib/tenant";
import { RundownManager } from "@/components/admin/rundown-manager";
import { requireAdminPage } from "../shared";

export const instant = false;

export default async function KelolaRundownPage() {
  const ctx = await requireAdminPage();
  const activeTenant = ctx.activeTenant ?? ctx.ownTenant;
  const days = await readAdminRundown(activeTenant.id);

  return (
    <RundownManager
      days={days}
      publicHref={`${tenantHomePath(activeTenant.slug)}#rundown`}
      tenantName={activeTenant.nama}
    />
  );
}
