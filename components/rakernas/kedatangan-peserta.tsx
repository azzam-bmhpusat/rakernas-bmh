import Link from "next/link";
import { CalendarClock, ChevronRight, MapPin, Users } from "lucide-react";
import { cn } from "cn";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { Skeleton } from "@/components/ui/skeleton";
import { buttonVariants } from "@/components/ui/button";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatArrival, whatsappLink } from "@/lib/profile-contact";

type Peserta = {
  id: string;
  nama: string | null;
  perwakilan_daerah: string | null;
  rencana_kedatangan: string | null;
  no_whatsapp: string | null;
};

export function KedatanganHero({ title }: { title: string }) {
  return (
    <header>
      <nav aria-label="Breadcrumb" className="flex min-w-0 flex-wrap items-center gap-1.5 text-sm text-ink-muted">
        <Link href="/" className="hover:text-brand-green-deep hover:underline">Beranda</Link>
        <ChevronRight className="size-3.5 shrink-0" aria-hidden />
        <Link href="/profile" className="hover:text-brand-green-deep hover:underline">Profil</Link>
        <ChevronRight className="size-3.5 shrink-0" aria-hidden />
        <span aria-current="page" className="font-medium text-ink dark:text-foreground">{title}</span>
      </nav>
      <h1 className="mt-4 font-heading text-3xl font-bold tracking-tight text-brand-green-deep md:text-5xl dark:text-foreground">
        {title}
      </h1>
      <p className="mt-3 max-w-2xl text-base text-ink-muted">
        Jadwal kedatangan seluruh peserta Rakernas. Hubungi sesama peserta lewat WhatsApp untuk koordinasi keberangkatan.
      </p>
      <Link
        href="/profile#rencana_kedatangan"
        className={cn(buttonVariants({ variant: "outline" }), "mt-5 h-11 gap-2 rounded-xl px-5")}
      >
        <CalendarClock className="size-[18px] shrink-0" aria-hidden />
        Ubah Rencana Kedatangan
      </Link>
    </header>
  );
}

function Empty({ children }: { children: string }) {
  return <span className="text-ink-muted italic">{children}</span>;
}

function WaLink({ no, nama, className }: { no: string | null; nama: string; className?: string }) {
  const href = whatsappLink(no);
  if (!href) return <Empty>-</Empty>;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Chat WhatsApp ${nama} di ${no} (tab baru)`}
      className={cn(
        "inline-flex max-w-full items-center gap-1.5 font-medium text-brand-green-deep hover:underline dark:text-brand-gold-soft",
        className,
      )}
    >
      <WhatsAppIcon className="size-4 shrink-0 text-[#25D366]" />
      <span className="wrap-anywhere">{no}</span>
    </a>
  );
}

/** Daftar kedatangan peserta (role `peserta`); dirender di balik ProfileGate karena memuat kontak privat. */
export async function KedatanganPeserta() {
  const { data } = await createAdminClient()
    .from("profiles")
    .select("id, nama, perwakilan_daerah, rencana_kedatangan, no_whatsapp")
    .eq("role", "peserta")
    .order("rencana_kedatangan", { ascending: true, nullsFirst: false })
    .order("nama", { ascending: true });
  const peserta = (data ?? []) as Peserta[];
  const terisi = peserta.filter((p) => p.rencana_kedatangan).length;

  if (peserta.length === 0) {
    return (
      <p className="rounded-3xl border border-line bg-white p-8 text-center text-ink-muted shadow-sm">
        Belum ada data peserta.
      </p>
    );
  }

  return (
    <div className="space-y-5">
      <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-muted">
        <span className="inline-flex items-center gap-1.5">
          <Users className="size-4" aria-hidden />
          <strong className="text-ink tabular-nums">{peserta.length}</strong> peserta
        </span>
        <span className="inline-flex items-center gap-1.5">
          <CalendarClock className="size-4" aria-hidden />
          <strong className="text-ink tabular-nums">{terisi}</strong> sudah mengisi rencana kedatangan
        </span>
      </p>

      {/* Mobile: kartu, tanpa tabel agar tidak ada scroll horizontal. */}
      <ul className="space-y-3 md:hidden">
        {peserta.map((p) => {
          const nama = p.nama?.trim() || "Tanpa nama";
          return (
            <li key={p.id} className="rounded-2xl border border-line bg-white p-4 shadow-sm">
              <p className="wrap-anywhere font-semibold text-ink">{nama}</p>
              <dl className="mt-2 space-y-1.5 text-sm">
                <div className="flex items-start gap-2">
                  <dt><MapPin className="mt-0.5 size-4 text-ink-muted" aria-label="Perwakilan daerah" /></dt>
                  <dd className="min-w-0 wrap-anywhere text-ink">{p.perwakilan_daerah || <Empty>Belum diisi</Empty>}</dd>
                </div>
                <div className="flex items-start gap-2">
                  <dt><CalendarClock className="mt-0.5 size-4 text-ink-muted" aria-label="Rencana kedatangan" /></dt>
                  <dd className="min-w-0 wrap-anywhere text-ink">{formatArrival(p.rencana_kedatangan) ?? <Empty>Belum diisi</Empty>}</dd>
                </div>
              </dl>
              {whatsappLink(p.no_whatsapp) && (
                <div className="mt-3 border-t border-line pt-3 text-sm">
                  <WaLink no={p.no_whatsapp} nama={nama} />
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {/* Tablet & desktop: tabel lebar tetap; sel membungkus teks, bukan melebar. */}
      <div className="hidden overflow-hidden rounded-3xl border border-line bg-white shadow-sm md:block">
        <table className="w-full table-fixed text-left text-sm">
          <thead className="bg-secondary/70 text-xs font-semibold tracking-wide text-ink-muted uppercase">
            <tr>
              <th scope="col" className="w-12 px-4 py-3">No</th>
              <th scope="col" className="px-4 py-3">Nama</th>
              <th scope="col" className="px-4 py-3">Perwakilan Daerah</th>
              <th scope="col" className="px-4 py-3">Rencana Kedatangan</th>
              <th scope="col" className="w-[22%] px-4 py-3">WhatsApp</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {peserta.map((p, i) => {
              const nama = p.nama?.trim() || "Tanpa nama";
              return (
                <tr key={p.id} className="align-top">
                  <td className="px-4 py-3 text-ink-muted tabular-nums">{i + 1}</td>
                  <td className="px-4 py-3 font-semibold wrap-anywhere text-ink">{nama}</td>
                  <td className="px-4 py-3 wrap-anywhere text-ink">{p.perwakilan_daerah || <Empty>Belum diisi</Empty>}</td>
                  <td className="px-4 py-3 wrap-anywhere text-ink">{formatArrival(p.rencana_kedatangan) ?? <Empty>Belum diisi</Empty>}</td>
                  <td className="px-4 py-3"><WaLink no={p.no_whatsapp} nama={nama} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function KedatanganSkeleton() {
  return (
    <div role="status" aria-label="Memuat konten" aria-busy className="space-y-3">
      <Skeleton className="h-5 w-72 max-w-full" />
      {Array.from({ length: 6 }, (_, i) => (
        <Skeleton key={i} className="h-20 w-full rounded-2xl md:h-12" />
      ))}
    </div>
  );
}
