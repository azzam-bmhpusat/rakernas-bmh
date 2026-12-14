import { Suspense } from "react";
import { AdminPage } from "@/components/motion/admin-motion";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { BadgeCheck } from "lucide-react";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAdminContext } from "@/lib/auth/admin-context";
import { QrScanner } from "@/components/admin/qr-scanner";
import { Skeleton } from "@/components/ui/skeleton";

async function ScanAbsenContent() {
  await connection();
  const ctx = await getAdminContext();
  if (!ctx) redirect("/login");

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
    <AdminPage className="space-y-3 md:space-y-5">
      <div className="flex flex-col gap-3.5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="hidden text-[11px] font-bold tracking-wider text-brand-green-text uppercase md:block">
            {activeTenant.nama} &bull; Absensi
          </p>
          <h1 className="font-heading text-lg font-bold text-primary sm:text-2xl md:text-[28px]">
            Scan QR Absensi
          </h1>
          <p className="hidden text-sm text-ink-muted sm:block">
            Pilih sesi, lalu arahkan kamera ke QR pribadi peserta atau panitia di halaman Profil.
          </p>
        </div>

        <div className="hidden flex-wrap items-center gap-2.5 sm:flex">
          <span className="inline-flex h-[42px] items-center gap-2 rounded-xl border border-brand-green/30 bg-green-100/50 px-3.5 text-xs font-semibold text-brand-green-text">
            <span className="size-2 rounded-full bg-brand-green" aria-hidden="true" />
            <span>Kamera Siap</span>
          </span>
          <Link
            href="/admin/verifikasi-qr"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-[42px] items-center gap-2 rounded-xl border border-line bg-white px-4 text-xs font-semibold text-primary shadow-2xs transition-colors hover:bg-secondary"
          >
            <BadgeCheck className="size-4 text-brand-green-text" aria-hidden="true" />
            <span>Buka Verifikasi QR</span>
          </Link>
        </div>
      </div>

      <QrScanner sessions={sessions} />
    </AdminPage>
  );
}

export default function ScanAbsenPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-5">
          <Skeleton className="h-16 w-72 rounded-xl" />
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
            <Skeleton className="h-[420px] rounded-2xl" />
            <Skeleton className="h-[380px] rounded-2xl" />
          </div>
        </div>
      }
    >
      <ScanAbsenContent />
    </Suspense>
  );
}
