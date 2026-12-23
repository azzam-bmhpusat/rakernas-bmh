import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { Users } from "lucide-react";
import { KONTRIBUTOR_PATH, KontribusiSemua } from "@/components/rakernas/kontribusi-section";
import { GaleriSkeleton } from "@/components/rakernas/publikasi-skeleton";
import { ProfileGate } from "@/components/rakernas/profile-gate";
import { PublicPage } from "@/components/rakernas/public-page";
import { PublikasiHero } from "@/components/rakernas/publikasi-ui";
import { checkMemberAccess } from "@/lib/auth/member-access";
import { tenantHomePath } from "@/lib/tenant";
import { buildSocialMetadata } from "@/lib/og-metadata";

export const instant = false;

const TITLE = "Foto Kontributor";

export const metadata: Metadata = {
  title: TITLE,
  ...buildSocialMetadata({ title: TITLE, path: KONTRIBUTOR_PATH }),
};

async function KontributorHero() {
  await connection();
  const access = await checkMemberAccess();
  return (
    <PublikasiHero
      title={TITLE}
      homeHref={tenantHomePath(access.tenant?.slug)}
      share={{ path: KONTRIBUTOR_PATH }}
      badge={{ icon: Users, label: "Dari peserta" }}
      description="Foto kegiatan Rapat Kerja yang dikirim langsung oleh peserta. Klik foto untuk melihat lebih besar dan mengunduhnya."
      image="/publikasi/galeri-kegiatan.jpg"
      stats={[]}
    />
  );
}

export default function FotoKontributorPage() {
  return (
    <PublicPage
      title={TITLE}
      hero={<KontributorHero />}
    >
      <Suspense fallback={<GaleriSkeleton />}>
        <ProfileGate path={KONTRIBUTOR_PATH}>
          <KontribusiSemua />
        </ProfileGate>
      </Suspense>
    </PublicPage>
  );
}
