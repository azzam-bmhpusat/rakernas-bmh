import { readAdminRows } from "@/lib/content/server";
import { ContentManager, type ContentRowData } from "@/components/admin/content-manager";
import { KontenHeader, requireAdminPage } from "../shared";

export const instant = false;

export default async function KelolaNotulaRapatPage() {
  await requireAdminPage();
  const [rows, highlights] = await Promise.all([
    readAdminRows<ContentRowData>("meeting_minutes"),
    readAdminRows<ContentRowData>("meeting_highlights"),
  ]);
  return (
    <>
      <KontenHeader title="Notula Rapat" description="Notula, sesi &amp; narasumber, dan poin Keputusan Kunci Rakernas." publicHref="/publikasi/notula-rapat" />
      <ContentManager kind="notula" rows={rows} />
      <ContentManager kind="highlight" rows={highlights} />
    </>
  );
}
