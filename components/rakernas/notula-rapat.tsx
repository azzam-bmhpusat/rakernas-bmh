import { connection } from "next/server";
import { CalendarDays, Mic, NotebookPen } from "lucide-react";
import { PublikasiHero } from "@/components/rakernas/publikasi-ui";
import { checkMemberAccess } from "@/lib/auth/member-access";
import { getKeputusanKunci, getNotulaRapat } from "@/lib/content/server";
import { tenantHomePath } from "@/lib/tenant";
import { NotulaRapatList } from "@/components/rakernas/notula-rapat-list";

/** Notula rapat (dikelola di dashboard: Kelola Konten). */
export async function NotulaRapat() {
  await connection();
  const access = await checkMemberAccess();
  const [notula, kunci] = await Promise.all([
    getNotulaRapat(access.tenantId),
    getKeputusanKunci(access.tenantId),
  ]);
  if (notula.length === 0) return <p className="text-sm text-muted-foreground">Belum ada notula rapat.</p>;
  return <NotulaRapatList notula={notula} kunci={kunci} />;
}

export async function NotulaHero({ title }: { title: string }) {
  await connection();
  const access = await checkMemberAccess();
  const notula = access.user ? await getNotulaRapat(access.tenantId) : [];
  return (
    <PublikasiHero
      title={title}
      homeHref={tenantHomePath(access.tenant?.slug)}
      share={{ path: "/publikasi/notula-rapat" }}
      badge={{ icon: NotebookPen, label: "Hasil Rapat" }}
      description="Notula dan ringkasan keputusan rapat sebagai acuan tindak lanjut seluruh peserta."
      image="/publikasi/notula-rapat.jpg"
      stats={[
        { icon: NotebookPen, value: notula.length, label: "Notula" },
        { icon: Mic, value: notula.reduce((n, x) => n + x.sesi.length, 0), label: "Narasumber" },
        { icon: CalendarDays, value: new Set(notula.map((n) => n.tanggalIso)).size, label: "Hari" },
      ]}
    />
  );
}
