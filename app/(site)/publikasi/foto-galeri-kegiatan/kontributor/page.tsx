import type { Metadata } from "next";
import { Suspense } from "react";
import { Users } from "lucide-react";
import { KONTRIBUTOR_PATH, KontribusiSemua } from "@/components/rakernas/kontribusi-section";
import { GaleriSkeleton } from "@/components/rakernas/publikasi-skeleton";
import { ProfileGate } from "@/components/rakernas/profile-gate";
import { PublicPage } from "@/components/rakernas/public-page";
import { PublikasiHero } from "@/components/rakernas/publikasi-ui";
import { buildSocialMetadata } from "@/lib/og-metadata";

export const instant = false;

const TITLE = "Foto Kontributor";

export const metadata: Metadata = {
  title: TITLE,
  ...buildSocialMetadata({ title: TITLE, path: KONTRIBUTOR_PATH }),
};

export default function FotoKontributorPage() {
  return (
    <PublicPage
      title={TITLE}
      hero={
        <PublikasiHero
          title={TITLE}
          share={{ path: KONTRIBUTOR_PATH }}
          badge={{ icon: Users, label: "Dari peserta" }}
          description="Foto kegiatan Rakernas yang dikirim langsung oleh peserta. Klik foto untuk melihat lebih besar dan mengunduhnya."
          image="/galeri-fasilitas-hotel/ruang-acara.jpg"
          stats={[]}
        />
      }
    >
      <Suspense fallback={<GaleriSkeleton />}>
        <ProfileGate path={KONTRIBUTOR_PATH}>
          <KontribusiSemua />
        </ProfileGate>
      </Suspense>
    </PublicPage>
  );
}
