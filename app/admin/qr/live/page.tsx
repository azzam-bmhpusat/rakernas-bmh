import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAdminContext } from "@/lib/auth/admin-context";
import { normalizeEventDisplayName } from "@/lib/event-title";
import { LiveBoard } from "@/components/admin/live/live-board";
import "@/components/iso/iso.css";
import "@/components/admin/live/live-board.css";

export const metadata: Metadata = {
  title: "QR Presensi Dinamis",
  robots: { index: false, follow: false },
};

async function LiveQrLoader() {
  await connection();
  const ctx = await getAdminContext();
  if (!ctx) redirect("/login");
  if (!ctx.isSuperAdmin) redirect("/dashboard");

  const activeTenant = ctx.activeTenant ?? ctx.ownTenant;
  const fallbackName = activeTenant.isPusat
    ? process.env.NEXT_PUBLIC_EVENT_NAME || "Silaturahim & Rapat Kerja BMH 2027"
    : `Rapat Kerja ${activeTenant.nama}`;

  const { data } = await createAdminClient()
    .from("event_settings")
    .select("event_name")
    .eq("tenant_id", activeTenant.id)
    .maybeSingle();

  const eventName = normalizeEventDisplayName((data?.event_name as string | undefined) || fallbackName);
  return <LiveBoard eventName={eventName} tenantId={activeTenant.id} />;
}

export default function AdminLiveQrPage() {
  return (
    <Suspense fallback={<main className="page-bg h-dvh" />}>
      <LiveQrLoader />
    </Suspense>
  );
}
