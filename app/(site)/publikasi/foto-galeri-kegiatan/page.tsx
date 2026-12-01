import type { Metadata } from "next";
import { Suspense } from "react";
import { GaleriHero, GaleriKegiatan } from "@/components/rakernas/galeri-kegiatan";
import { GaleriSkeleton } from "@/components/rakernas/publikasi-skeleton";
import { KontribusiPreview } from "@/components/rakernas/kontribusi-section";
import { ProfileGate } from "@/components/rakernas/profile-gate";
import { PublicPage } from "@/components/rakernas/public-page";
import { buildSocialMetadata } from "@/lib/og-metadata";

export const instant = false;

const TITLE = "Foto Galeri Kegiatan";

export const metadata: Metadata = {
  title: TITLE,
  ...buildSocialMetadata({ title: TITLE, path: "/publikasi/foto-galeri-kegiatan" }),
};

export default function FotoGaleriKegiatanPage() {
  return (
    <PublicPage
      title={TITLE}
      hero={<GaleriHero title={TITLE} />}
    >
      <Suspense fallback={<GaleriSkeleton />}>
        <ProfileGate path="/publikasi/foto-galeri-kegiatan">
          <GaleriKegiatan />
          <KontribusiPreview />
        </ProfileGate>
      </Suspense>
    </PublicPage>
  );
}
