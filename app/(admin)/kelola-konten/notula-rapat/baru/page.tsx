import { NotulaForm } from "@/components/admin/notula-form";
import { requireAdminPage } from "../../shared";

export const instant = false;

export default async function BuatNotulaRapatPage() {
  const ctx = await requireAdminPage();
  const activeTenant = ctx.activeTenant ?? ctx.ownTenant;
  return <NotulaForm tenantName={activeTenant.nama} />;
}
