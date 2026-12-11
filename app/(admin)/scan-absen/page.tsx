import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAdminContext } from "@/lib/auth/admin-context";
import { QrScanner } from "@/components/admin/qr-scanner";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

async function ScanAbsenContent() {
  await connection();
  const ctx = await getAdminContext();
  if (!ctx) redirect("/admin/login?error=forbidden");

  const activeTenant = ctx.activeTenant ?? ctx.ownTenant;
  const { data } = await createAdminClient()
    .from("sessions")
    .select("id, nama, is_active")
    .eq("tenant_id", activeTenant.id)
    .order("hari", { ascending: true })
    .order("id", { ascending: true });
  const sessions = (data || []).map((s) => ({
    id: s.id as number,
    nama: s.nama as string,
    aktif: s.is_active !== false,
  }));

  return (
    <div className="mx-auto w-full min-w-0 max-w-xl space-y-5">
      <div className="space-y-1.5">
        <p className="text-xs font-semibold tracking-wider text-brand-green-text uppercase">
          {activeTenant.nama}
        </p>
        <h1 className="font-heading text-2xl font-bold text-primary">Scan QR Absensi</h1>
        <p className="text-sm leading-relaxed text-ink-muted">
          Pilih sesi, lalu arahkan kamera ke QR pribadi peserta/panitia di halaman Profil mereka.
        </p>
      </div>
      <Card className="gap-0 rounded-2xl border border-line bg-white/95 py-0 shadow-sm">
        <CardContent className="p-4 sm:p-6">
          <QrScanner sessions={sessions} />
        </CardContent>
      </Card>
    </div>
  );
}

export default function ScanAbsenPage() {
  return (
    <Suspense fallback={<Skeleton className="mx-auto h-96 w-full max-w-xl rounded-2xl" />}>
      <ScanAbsenContent />
    </Suspense>
  );
}
