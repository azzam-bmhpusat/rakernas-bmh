import { CalendarDays, Gavel, NotebookPen } from "lucide-react";
import { PublikasiHero } from "@/components/rakernas/publikasi-ui";
import { getKeputusanKunci, getNotulaRapat } from "@/lib/content/server";
import { NotulaRapatList } from "@/components/rakernas/notula-rapat-list";

/** Notula rapat Rakernas (dikelola di dashboard: Kelola Konten). */
export async function NotulaRapat() {
  const [notula, kunci] = await Promise.all([getNotulaRapat(), getKeputusanKunci()]);
  if (notula.length === 0) return <p className="text-sm text-muted-foreground">Belum ada notula rapat.</p>;
  return <NotulaRapatList notula={notula} kunci={kunci} />;
}

export async function NotulaHero({ title }: { title: string }) {
  const notula = await getNotulaRapat();
  return (
    <PublikasiHero
      title={title}
      share={{ path: "/publikasi/notula-rapat" }}
      badge={{ icon: NotebookPen, label: "Hasil Rapat" }}
      description="Notula dan ringkasan keputusan rapat Rakernas BMH sebagai acuan tindak lanjut seluruh perwakilan."
      image="/galeri-fasilitas-hotel/belakang-gedung.jpg"
      stats={[
        { icon: NotebookPen, value: notula.length, label: "Notula" },
        { icon: Gavel, value: notula.reduce((n, x) => n + x.keputusan.length, 0), label: "Keputusan" },
        { icon: CalendarDays, value: new Set(notula.map((n) => n.tanggalIso)).size, label: "Hari" },
      ]}
    />
  );
}
