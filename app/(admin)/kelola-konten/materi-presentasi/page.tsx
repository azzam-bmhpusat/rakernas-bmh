import { readAdminRows } from "@/lib/content/server";
import { ContentManager, type ContentRowData } from "@/components/admin/content-manager";
import { KontenHeader, requireAdminPage } from "../shared";

export const instant = false;

export default async function KelolaMateriPresentasiPage() {
  const ctx = await requireAdminPage();
  const activeTenant = ctx.activeTenant ?? ctx.ownTenant;
  const rows = await readAdminRows<ContentRowData>("presentation_materials", activeTenant.id);
  return (
    <>
      <KontenHeader
        title="Materi Presentasi"
        description="Materi presentasi yang dapat diunduh peserta."
        publicHref="/publikasi/materi-presentasi-rakernas"
        tenantName={activeTenant.nama}
      />
      <ContentManager kind="materi" rows={rows} />
    </>
  );
}
