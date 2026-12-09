import type { Metadata } from "next";
import { Suspense } from "react";
import { PublicPage } from "@/components/rakernas/public-page";
import {
  AttendanceHistory,
  AttendanceHistoryHero,
  AttendanceHistorySkeleton,
} from "@/components/profile/attendance-history";

const TITLE = "Riwayat Absensi";

export const metadata: Metadata = {
  title: TITLE,
  robots: { index: false, follow: false },
};

export default function RiwayatAbsensiPage() {
  return (
    <PublicPage title={TITLE} hero={<AttendanceHistoryHero title={TITLE} />}>
      <Suspense fallback={<AttendanceHistorySkeleton />}>
        <AttendanceHistory />
      </Suspense>
    </PublicPage>
  );
}
