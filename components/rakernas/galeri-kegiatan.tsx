import { connection } from "next/server";
import { CalendarDays, Camera, Images } from "lucide-react";
import { PublikasiHero } from "@/components/rakernas/publikasi-ui";
import { checkMemberAccess } from "@/lib/auth/member-access";
import { getAlbumKegiatan } from "@/lib/content/server";
import { tenantHomePath } from "@/lib/tenant";
import { GaleriKegiatanList } from "@/components/rakernas/galeri-kegiatan-list";

/** Album foto kegiatan (dikelola di dashboard: Kelola Konten). */
export async function GaleriKegiatan() {
  await connection();
  const access = await checkMemberAccess();
  const albums = await getAlbumKegiatan(access.tenantId);
  if (albums.length === 0) return <p className="text-sm text-muted-foreground">Belum ada album foto.</p>;
  return <GaleriKegiatanList albums={albums} />;
}

export async function GaleriHero({ title }: { title: string }) {
  await connection();
  const access = await checkMemberAccess();
  const albums = access.user ? await getAlbumKegiatan(access.tenantId) : [];
  return (
    <PublikasiHero
      title={title}
      homeHref={tenantHomePath(access.tenant?.slug)}
      share={{ path: "/publikasi/foto-galeri-kegiatan" }}
      badge={{ icon: Images, label: "Dokumentasi" }}
      description="Kumpulan foto dokumentasi kegiatan BMH dari setiap sesi dan agenda — dari pembukaan hingga penutupan."
      image="/publikasi/galeri-kegiatan.jpg"
      stats={[
        { icon: Images, value: albums.length, label: "Album" },
        { icon: Camera, value: albums.reduce((n, a) => n + a.jumlahFoto, 0), label: "Foto" },
        { icon: CalendarDays, value: new Set(albums.map((a) => a.tanggalIso)).size, label: "Hari" },
      ]}
    />
  );
}
