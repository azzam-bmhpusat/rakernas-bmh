import { readAdminRows } from "@/lib/content/server";
import { ContentManager, type ContentRowData } from "@/components/admin/content-manager";
import { KontenHeader, requireAdminPage } from "../shared";

export const instant = false;

export default async function KelolaFotoGaleriPage() {
  const ctx = await requireAdminPage();
  const activeTenant = ctx.activeTenant ?? ctx.ownTenant;
  const rows = await readAdminRows<ContentRowData>("gallery_albums", activeTenant.id);
  return (
    <>
      <KontenHeader
        title="Foto Galeri Kegiatan"
        description="Album foto yang tampil di halaman Publikasi."
        publicHref="/publikasi/foto-galeri-kegiatan"
        tenantName={activeTenant.nama}
      />
      <ContentManager kind="album" rows={rows} />
    </>
  );
}
