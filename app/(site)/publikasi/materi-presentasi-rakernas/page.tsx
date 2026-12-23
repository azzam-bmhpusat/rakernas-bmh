import type { Metadata } from "next";
import { Suspense } from "react";
import { MateriHero, MateriPresentasi } from "@/components/rakernas/materi-presentasi";
import { MateriSkeleton } from "@/components/rakernas/publikasi-skeleton";
import { ProfileGate } from "@/components/rakernas/profile-gate";
import { PublicPage } from "@/components/rakernas/public-page";
import { buildSocialMetadata } from "@/lib/og-metadata";

export const instant = false;

const TITLE = "Materi Presentasi Rapat Kerja";

export const metadata: Metadata = {
  title: TITLE,
  ...buildSocialMetadata({ title: TITLE, path: "/publikasi/materi-presentasi-rakernas" }),
};

export default function MateriPresentasiRakernasPage() {
  return (
    <PublicPage
      title={TITLE}
      hero={<MateriHero title={TITLE} />}
    >
      <Suspense fallback={<MateriSkeleton />}>
        <ProfileGate path="/publikasi/materi-presentasi-rakernas">
          <MateriPresentasi />
        </ProfileGate>
      </Suspense>
    </PublicPage>
  );
}
