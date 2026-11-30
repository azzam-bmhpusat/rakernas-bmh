import type { Metadata } from "next";
import { Suspense } from "react";
import { NotulaHero, NotulaRapat } from "@/components/rakernas/notula-rapat";
import { NotulaSkeleton } from "@/components/rakernas/publikasi-skeleton";
import { ProfileGate } from "@/components/rakernas/profile-gate";
import { PublicPage } from "@/components/rakernas/public-page";
import { buildSocialMetadata } from "@/lib/og-metadata";

export const instant = false;

const TITLE = "Notula Rapat";

export const metadata: Metadata = {
  title: TITLE,
  ...buildSocialMetadata({ title: TITLE, path: "/publikasi/notula-rapat" }),
};

export default function NotulaRapatPage() {
  return (
    <PublicPage
      title={TITLE}
      hero={<NotulaHero title={TITLE} />}
    >
      <Suspense fallback={<NotulaSkeleton />}>
        <ProfileGate path="/publikasi/notula-rapat">
          <NotulaRapat />
        </ProfileGate>
      </Suspense>
    </PublicPage>
  );
}
