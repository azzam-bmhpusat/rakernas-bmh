import type { Metadata } from "next";
import { VerificationBoard } from "@/components/admin/verifikasi/verification-board";

export const metadata: Metadata = {
  title: "Verifikasi QR Code",
  robots: { index: false, follow: false },
};

/** Layar videotron: identitas + foto peserta tampil realtime setiap admin men-scan QR. */
export default function VerifikasiQrPage() {
  const eventName = process.env.NEXT_PUBLIC_EVENT_NAME || "Silaturahim & Rapat Kerja Nasional BMH 2027";
  return <VerificationBoard eventName={eventName} />;
}
