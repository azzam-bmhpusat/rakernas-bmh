import { readAdminRows } from "@/lib/content/server";
import { ContentManager, type ContentRowData } from "@/components/admin/content-manager";
import { requireAdminPage } from "../shared";

export const instant = false;

export default async function KelolaNotulaRapatPage() {
  const ctx = await requireAdminPage();
  const activeTenant = ctx.activeTenant ?? ctx.ownTenant;
  const [rows, highlights] = await Promise.all([
    readAdminRows<ContentRowData>("meeting_minutes", activeTenant.id),
    readAdminRows<ContentRowData>("meeting_highlights", activeTenant.id),
  ]);
  return (
    <div className="space-y-6">
      <ContentManager
        kind="notula"
        rows={rows}
        createHref="/kelola-konten/notula-rapat/baru"
        editHrefTemplate="/kelola-konten/notula-rapat/[id]/edit"
        pageTitle="Notula Rapat"
        pageDescription="Catatan jalannya sidang, sesi & narasumber, serta poin Keputusan Kunci Rapat Kerja."
        publicHref="/publikasi/notula-rapat"
        tenantName={activeTenant.nama}
      />
      <ContentManager
        kind="highlight"
        rows={highlights}
        secondaryHeader
        sectionSubtitle="Poin angka strategis yang ditampilkan pada ringkasan halaman publik Notula Rapat."
      />
    </div>
  );
}
