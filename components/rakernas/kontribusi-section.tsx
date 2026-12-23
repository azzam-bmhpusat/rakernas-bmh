import Link from "next/link";
import { connection } from "next/server";
import { ArrowLeft, ArrowRight, Camera } from "lucide-react";
import { checkMemberAccess } from "@/lib/auth/member-access";
import { getFotoKontributor } from "@/lib/content/server";
import { KontribusiGaleri } from "@/components/rakernas/kontribusi-galeri";
import { KontribusiUpload } from "@/components/rakernas/kontribusi-upload";

export const KONTRIBUTOR_PATH = "/publikasi/foto-galeri-kegiatan/kontributor";
const PREVIEW_COUNT = 6;

function EmptyState() {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-line px-6 py-10 text-center">
      <Camera className="size-6 text-ink-muted" aria-hidden />
      <p className="text-sm font-medium text-ink">Belum ada foto dari kontributor</p>
      <p className="text-xs text-ink-muted">Jadilah yang pertama mengirim foto kegiatan.</p>
    </div>
  );
}

function isActiveTenantAdmin(access: Awaited<ReturnType<typeof checkMemberAccess>>): boolean {
  return (
    access.isSuperAdmin ||
    access.memberships.some((m) => m.tenant.id === access.tenantId && m.role === "admin")
  );
}

/** Ringkasan di halaman galeri: 6 foto terbaru + tombol kirim + tautan ke semua foto. */
export async function KontribusiPreview() {
  await connection();
  const access = await checkMemberAccess();
  const photos = await getFotoKontributor(access.tenantId);
  const isAdmin = isActiveTenantAdmin(access);
  return (
    <section aria-labelledby="kontribusi-heading" className="mt-12 space-y-5 border-t border-line pt-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h2 id="kontribusi-heading" className="font-heading text-xl font-bold text-ink dark:text-foreground">
            Foto dari peserta <span className="text-sm font-normal text-ink-muted tabular-nums">({photos.length})</span>
          </h2>
          <p className="text-sm text-ink-muted">Kirim foto kegiatan dari kamera atau galeri HP Anda.</p>
        </div>
        <KontribusiUpload />
      </div>
      {photos.length === 0 ? (
        <EmptyState />
      ) : (
        <>
          <KontribusiGaleri photos={photos.slice(0, PREVIEW_COUNT)} isAdmin={isAdmin} />
          <Link
            href={KONTRIBUTOR_PATH}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-green-deep hover:underline dark:text-brand-gold-soft"
          >
            Lihat semua {photos.length} foto <ArrowRight className="size-4" aria-hidden />
          </Link>
        </>
      )}
    </section>
  );
}

/** Halaman semua foto kontributor. */
export async function KontribusiSemua() {
  await connection();
  const access = await checkMemberAccess();
  const photos = await getFotoKontributor(access.tenantId);
  const isAdmin = isActiveTenantAdmin(access);
  return (
    <div className="space-y-6">
      <Link
        href="/publikasi/foto-galeri-kegiatan"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-green-deep hover:underline dark:text-brand-gold-soft"
      >
        <ArrowLeft className="size-4" aria-hidden /> Kembali ke Foto Galeri Kegiatan
      </Link>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-ink-muted">
          <span className="font-semibold text-ink tabular-nums">{photos.length}</span> foto dari peserta, terbaru di atas.
          {isAdmin && " Anda dapat menghapus foto sebagai admin."}
        </p>
        <KontribusiUpload />
      </div>
      {photos.length === 0 ? <EmptyState /> : <KontribusiGaleri photos={photos} isAdmin={isAdmin} />}
    </div>
  );
}
