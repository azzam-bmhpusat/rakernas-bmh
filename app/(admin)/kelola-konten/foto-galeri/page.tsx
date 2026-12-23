import { readAdminRows } from "@/lib/content/server";
import { ContentManager, type ContentRowData } from "@/components/admin/content-manager";
import { requireAdminPage } from "../shared";

export const instant = false;

export default async function KelolaFotoGaleriPage() {
  const ctx = await requireAdminPage();
  const activeTenant = ctx.activeTenant ?? ctx.ownTenant;
  const rows = await readAdminRows<ContentRowData>("gallery_albums", activeTenant.id);
  return (
    <ContentManager
      kind="album"
      rows={rows}
      pageTitle="Foto Galeri Kegiatan"
      pageDescription="Album foto dokumentasi Rapat Kerja yang tampil di halaman Publikasi."
      publicHref="/publikasi/foto-galeri-kegiatan"
      tenantName={activeTenant.nama}
    />
  );
}
