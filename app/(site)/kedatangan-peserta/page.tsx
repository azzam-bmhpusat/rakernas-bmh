import type { Metadata } from "next";
import { Suspense } from "react";
import { KedatanganHero, KedatanganPeserta, KedatanganSkeleton } from "@/components/rakernas/kedatangan-peserta";
import { ProfileGate } from "@/components/rakernas/profile-gate";
import { PublicPage } from "@/components/rakernas/public-page";

export const instant = false;

const TITLE = "Kedatangan Peserta";

export const metadata: Metadata = {
  title: TITLE,
  robots: { index: false, follow: false },
};

export default function KedatanganPesertaPage() {
  return (
    <PublicPage title={TITLE} hero={<KedatanganHero title={TITLE} />}>
      <Suspense fallback={<KedatanganSkeleton />}>
        <ProfileGate path="/kedatangan-peserta">
          <KedatanganPeserta />
        </ProfileGate>
      </Suspense>
    </PublicPage>
  );
}
