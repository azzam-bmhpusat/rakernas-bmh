import { readAdminRows } from "@/lib/content/server";
import { ContentManager, type ContentRowData } from "@/components/admin/content-manager";
import { KontenHeader, requireAdminPage } from "../shared";

export const instant = false;

export default async function KelolaNotulaRapatPage() {
  const ctx = await requireAdminPage();
  const activeTenant = ctx.activeTenant ?? ctx.ownTenant;
  const [rows, highlights] = await Promise.all([
    readAdminRows<ContentRowData>("meeting_minutes", activeTenant.id),
    readAdminRows<ContentRowData>("meeting_highlights", activeTenant.id),
  ]);
  return (
    <>
      <KontenHeader
        title="Notula Rapat"
        description="Notula, sesi & narasumber, dan poin Keputusan Kunci."
        publicHref="/publikasi/notula-rapat"
        tenantName={activeTenant.nama}
      />
      <ContentManager
        kind="notula"
        rows={rows}
        createHref="/kelola-konten/notula-rapat/baru"
        editHref={(row) => `/kelola-konten/notula-rapat/${row.id}/edit`}
      />
      <ContentManager kind="highlight" rows={highlights} />
    </>
  );
}
