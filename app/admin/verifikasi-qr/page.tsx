import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAdminContext } from "@/lib/auth/admin-context";
import { qrVerifyChannel } from "@/lib/qr-verification";
import { VerificationBoard } from "@/components/admin/verifikasi/verification-board";

export const metadata: Metadata = {
  title: "Verifikasi QR Code",
  robots: { index: false, follow: false },
};

async function VerifikasiLoader() {
  await connection();
  const ctx = await getAdminContext();
  if (!ctx) redirect("/admin/login?error=forbidden");

  const activeTenant = ctx.activeTenant ?? ctx.ownTenant;
  const fallbackName = activeTenant.isPusat
    ? process.env.NEXT_PUBLIC_EVENT_NAME || "Silaturahim & Rapat Kerja Nasional BMH 2027"
    : `Rapat Kerja ${activeTenant.nama}`;

  const { data } = await createAdminClient()
    .from("event_settings")
    .select("event_name")
    .eq("tenant_id", activeTenant.id)
    .maybeSingle();

  const eventName = (data?.event_name as string | undefined) || fallbackName;
  return <VerificationBoard eventName={eventName} channelName={qrVerifyChannel(activeTenant.slug)} />;
}

/** Layar videotron: identitas + foto peserta tampil realtime setiap admin men-scan QR. */
export default function VerifikasiQrPage() {
  return (
    <Suspense fallback={<main className="h-dvh bg-[#0f1211]" />}>
      <VerifikasiLoader />
    </Suspense>
  );
}
