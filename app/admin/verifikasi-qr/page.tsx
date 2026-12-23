import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getEventSettings } from "@/lib/event-settings-server";
import { getAdminContext } from "@/lib/auth/admin-context";
import { normalizeEventDisplayName } from "@/lib/event-title";
import { qrVerifyChannel } from "@/lib/qr-verification";
import { VerificationBoard } from "@/components/admin/verifikasi/verification-board";

export const metadata: Metadata = {
  title: "Verifikasi QR Code",
  robots: { index: false, follow: false },
};

async function VerifikasiLoader() {
  await connection();
  const ctx = await getAdminContext();
  if (!ctx) redirect("/login");

  const activeTenant = ctx.activeTenant ?? ctx.ownTenant;
  const fallbackName = activeTenant.isPusat
    ? process.env.NEXT_PUBLIC_EVENT_NAME || "Silaturahim & Rapat Kerja BMH 2027"
    : `Rapat Kerja ${activeTenant.nama}`;

  const settings = await getEventSettings(activeTenant.id);
  return (
    <VerificationBoard
      eventName={normalizeEventDisplayName(settings.eventName || fallbackName)}
      logoUrl={activeTenant.isPusat ? undefined : settings.logoUrl}
      channelName={qrVerifyChannel(activeTenant.slug)}
    />
  );
}

/** Layar videotron: identitas + foto peserta tampil realtime setiap admin men-scan QR. */
export default function VerifikasiQrPage() {
  return (
    <Suspense fallback={<main className="h-dvh bg-[#0f1211]" />}>
      <VerifikasiLoader />
    </Suspense>
  );
}
