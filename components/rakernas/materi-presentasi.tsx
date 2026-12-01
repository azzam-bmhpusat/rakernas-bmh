import { CalendarDays, FileText, Mic, Presentation } from "lucide-react";
import { PublikasiHero } from "@/components/rakernas/publikasi-ui";
import { getMateriPresentasi } from "@/lib/content/server";
import { MateriPresentasiList } from "@/components/rakernas/materi-presentasi-list";

/** Materi presentasi Rakernas (dikelola di dashboard: Kelola Konten). */
export async function MateriPresentasi() {
  const materi = await getMateriPresentasi();
  if (materi.length === 0) return <p className="text-sm text-muted-foreground">Belum ada materi presentasi.</p>;
  return <MateriPresentasiList materi={materi} />;
}

export async function MateriHero({ title }: { title: string }) {
  const materi = await getMateriPresentasi();
  return (
    <PublikasiHero
      title={title}
      share={{ path: "/publikasi/materi-presentasi-rakernas" }}
      badge={{ icon: Presentation, label: "Materi Sesi" }}
      description="Unduh materi presentasi para pemateri dari setiap sesi Rakernas BMH — dalam format PDF dan PPTX."
      image="/galeri-fasilitas-hotel/gedung.jpg"
      stats={[
        { icon: FileText, value: materi.length, label: "Materi" },
        { icon: Mic, value: new Set(materi.map((m) => m.pemateri)).size, label: "Pemateri" },
        { icon: CalendarDays, value: new Set(materi.map((m) => m.tanggalIso)).size, label: "Hari" },
      ]}
    />
  );
}
