import { connection } from "next/server";
import { CalendarDays, FileText, Mic, Presentation } from "lucide-react";
import { PublikasiHero } from "@/components/rakernas/publikasi-ui";
import { checkMemberAccess } from "@/lib/auth/member-access";
import { getMateriPresentasi } from "@/lib/content/server";
import { tenantHomePath } from "@/lib/tenant";
import { MateriPresentasiList } from "@/components/rakernas/materi-presentasi-list";

/** Materi presentasi (dikelola di dashboard: Kelola Konten). */
export async function MateriPresentasi() {
  await connection();
  const access = await checkMemberAccess();
  const materi = await getMateriPresentasi(access.tenantId);
  if (materi.length === 0) return <p className="text-sm text-muted-foreground">Belum ada materi presentasi.</p>;
  return <MateriPresentasiList materi={materi} />;
}

export async function MateriHero({ title }: { title: string }) {
  await connection();
  const access = await checkMemberAccess();
  const materi = access.user ? await getMateriPresentasi(access.tenantId) : [];
  return (
    <PublikasiHero
      title={title}
      homeHref={tenantHomePath(access.tenant?.slug)}
      share={{ path: "/publikasi/materi-presentasi-rakernas" }}
      badge={{ icon: Presentation, label: "Materi Sesi" }}
      description="Unduh file presentasi (PDF, PPT/PPTX) atau buka tautan materi dari para pemateri di setiap sesi rapat."
      image="/publikasi/materi-presentasi.jpg"
      stats={[
        { icon: FileText, value: materi.length, label: "Materi" },
        { icon: Mic, value: new Set(materi.map((m) => m.pemateri)).size, label: "Pemateri" },
        { icon: CalendarDays, value: new Set(materi.map((m) => m.tanggalIso)).size, label: "Hari" },
      ]}
    />
  );
}
