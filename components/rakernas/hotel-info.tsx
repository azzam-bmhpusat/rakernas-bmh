import Image from "next/image";
import Link from "next/link";
import {
  Ban,
  BedDouble,
  Building2,
  ChevronRight,
  Clock,
  Info,
  MessageCircle,
  Shirt,
  Users,
  UtensilsCrossed,
  Wifi,
  type LucideIcon,
} from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { UserAvatar } from "@/components/auth/user-avatar";
import { DaftarKamar } from "@/components/rakernas/daftar-kamar";
import { ShareButton } from "@/components/rakernas/share-button";
import { inisial } from "@/lib/inisial";
import { getHotelContent } from "@/lib/content/server";
import { createClient } from "@/lib/supabase/server";
import type { Kamar } from "@/lib/content/schema";

const glass =
  "border border-white/80 bg-white/60 shadow-[0_12px_32px_rgba(7,59,51,0.10)] backdrop-blur-xl dark:border-white/10 dark:bg-card/50";

/** Header halaman: teks + statistik di kiri, foto kamar hotel di kanan. */
export async function HotelHero({ title }: { title: string }) {
  const { kamar } = await getHotelContent();
  const totalPeserta = kamar.reduce((n, k) => n + k.penghuni.length, 0);
  const totalLantai = new Set(kamar.map((k) => k.lantai)).size;
  const stats: { icon: LucideIcon; value: number; label: string }[] = [
    { icon: BedDouble, value: kamar.length, label: "Kamar" },
    { icon: Users, value: totalPeserta, label: "Peserta" },
    { icon: Building2, value: totalLantai, label: "Lantai" },
  ];

  return (
    <header className="relative isolate grid items-center gap-10 lg:grid-cols-[1fr_520px] lg:gap-14">
      <span aria-hidden className="pointer-events-none absolute -top-32 -left-40 -z-10 size-[520px] rounded-full bg-[radial-gradient(circle,rgba(57,186,135,0.25),transparent_70%)]" />
      <span aria-hidden className="pointer-events-none absolute -right-32 -bottom-20 -z-10 size-[460px] rounded-full bg-[radial-gradient(circle,rgba(254,183,56,0.22),transparent_70%)]" />

      <div>
        <div className="flex items-center justify-between gap-3">
          <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm text-ink-muted">
            <Link href="/" className="shrink-0 hover:text-brand-green-deep hover:underline">Beranda</Link>
            <ChevronRight className="size-3.5 shrink-0" aria-hidden />
            <span aria-current="page" className="truncate font-medium text-ink dark:text-foreground">{title}</span>
          </nav>
          <ShareButton title={title} path="/informasi-kamar-hotel" variant="light" />
        </div>
        <span className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-gold-50 px-3 py-1.5 text-xs font-semibold tracking-wider text-brand-gold-text ring-1 ring-brand-gold-soft/60">
          <BedDouble className="size-3.5" aria-hidden />
          PEMBAGIAN KAMAR
        </span>
        <h1 className="mt-4 font-heading text-4xl font-bold tracking-tight text-brand-green-deep md:text-[56px] md:leading-[1.1] dark:text-foreground">
          {title}
        </h1>
        <p className="mt-4 max-w-xl text-base text-ink-muted md:text-lg">
          Temukan kamar dan teman sekamar Anda selama Rakernas BMH. Ketik nama Anda untuk langsung melihat nomor kamar.
        </p>
        <dl className="mt-7 flex flex-wrap gap-6 md:gap-8">
          {stats.map(({ icon: Icon, value, label }) => (
            <div key={label} className="flex items-center gap-3">
              <span className="flex size-11 items-center justify-center rounded-2xl bg-green-100 text-brand-green-deep dark:bg-white/10 dark:text-brand-gold-soft">
                <Icon className="size-5" aria-hidden />
              </span>
              <div>
                <dd className="text-2xl leading-none font-bold text-ink tabular-nums dark:text-foreground">{value}</dd>
                <dt className="mt-1 text-xs text-ink-muted">{label}</dt>
              </div>
            </div>
          ))}
        </dl>
      </div>

      <div className="relative mx-auto w-full max-w-[520px] pr-6 pb-10 md:pr-10">
        <div className="relative aspect-[4/3] overflow-hidden rounded-[28px] shadow-xl ring-4 ring-white dark:ring-white/10">
          <Image src="/galeri-fasilitas-hotel/kamar.jpg" alt="Kamar hotel Ambhara Jakarta" fill priority sizes="(min-width: 1024px) 480px, 100vw" className="object-cover" />
        </div>
        <div className="absolute right-0 bottom-0 aspect-[8/7] w-32 overflow-hidden rounded-2xl shadow-lg ring-4 ring-white md:w-40 dark:ring-white/10">
          <Image src="/galeri-fasilitas-hotel/gedung.jpg" alt="" fill sizes="160px" className="object-cover" />
        </div>
        <div className={`absolute bottom-16 -left-2 flex items-center gap-2.5 rounded-2xl px-3 py-2 md:-left-6 ${glass}`}>
          <span className="flex size-8 items-center justify-center rounded-xl bg-brand-green-deep text-white">
            <BedDouble className="size-4" aria-hidden />
          </span>
          <span className="text-xs leading-tight">
            <span className="block text-ink-muted">Pembagian kamar</span>
            <span className="block font-semibold text-ink dark:text-foreground">
              {kamar.length} kamar · {totalLantai} lantai
            </span>
          </span>
        </div>
      </div>
    </header>
  );
}

function KamarAnda({ kamar, myId }: { kamar: Kamar; myId: string }) {
  return (
    <section
      aria-labelledby="kamar-anda"
      className="relative isolate overflow-hidden rounded-[28px] bg-brand-green-deep p-6 text-white shadow-lg md:p-10"
    >
      <span aria-hidden className="absolute -top-24 -right-16 -z-10 size-72 rounded-full bg-brand-green/30 blur-3xl" />
      <div className="grid gap-8 lg:grid-cols-[1fr_420px] lg:items-center">
        <div>
          <p id="kamar-anda" className="text-xs font-semibold tracking-[0.2em] text-brand-gold-soft">KAMAR ANDA</p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <p className="font-heading text-6xl leading-none font-bold tabular-nums md:text-7xl">{kamar.nomor}</p>
            <span className="rounded-full bg-white/15 px-3 py-1 text-sm font-medium ring-1 ring-white/20">Lantai {kamar.lantai}</span>
          </div>
          <p className="mt-4 max-w-xl text-sm text-white/75 md:text-base">
            Tunjukkan kartu peserta di lobi utama untuk mengambil kunci kamar.
          </p>
        </div>
        <div className="rounded-3xl bg-white/10 p-6 ring-1 ring-white/15 backdrop-blur-xl">
          <p className="text-sm font-semibold">Penghuni kamar</p>
          <ul className="mt-4 space-y-3">
            {kamar.penghuni.map((p) => (
              <li key={p.id} className="flex items-center gap-3">
                <UserAvatar
                  src={p.avatarUrl}
                  name={p.nama}
                  initials={inisial(p.nama)}
                  className={p.id === myId ? "size-10 bg-brand-gold text-sm font-semibold text-brand-green-deep" : "size-10 bg-white/15 text-sm font-semibold text-white"}
                />
                <span className="min-w-0">
                  <span className="block truncate font-medium">{p.nama}{p.id === myId && " (Anda)"}</span>
                  {p.wilayah !== "-" && <span className="block truncate text-sm text-white/65">{p.wilayah}</span>}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

const ikonInfo = (judul: string): LucideIcon => {
  const j = judul.toLowerCase();
  if (/check|waktu|jam/.test(j)) return Clock;
  if (/makan/.test(j)) return UtensilsCrossed;
  if (/laundry|cuci/.test(j)) return Shirt;
  if (/wi-?fi|fasilitas/.test(j)) return Wifi;
  if (/larang/.test(j)) return Ban;
  return Info;
};

/** Pembagian kamar peserta dan ketentuan hotel (dikelola di dashboard: Kelola Konten). */
export async function HotelInfo() {
  const [{ kamar, info, kontak }, supabase] = await Promise.all([getHotelContent(), createClient()]);
  const { data } = await supabase.auth.getUser();
  const myId = data.user?.id ?? null;
  const kamarSaya = myId ? kamar.find((k) => k.penghuni.some((p) => p.id === myId)) : undefined;

  return (
    <div className="space-y-14 md:space-y-20">
      {kamarSaya && myId && <KamarAnda kamar={kamarSaya} myId={myId} />}

      <section aria-label="Pembagian kamar">
        <DaftarKamar kamar={kamar} myId={myId} />
      </section>

      <section aria-labelledby="info-penting" className="grid gap-8 lg:grid-cols-[360px_1fr] lg:gap-12">
        <div className="space-y-4">
          <p className="text-xs font-semibold tracking-[0.2em] text-brand-gold-text">SEBELUM CHECK-IN</p>
          <h2 id="info-penting" className="font-heading text-3xl font-bold text-brand-green-deep md:text-4xl dark:text-foreground">
            Info &amp; Ketentuan
          </h2>
          <p className="text-ink-muted">Hal-hal yang perlu diketahui selama menginap di hotel.</p>
          {kontak && (
            <div className="rounded-3xl bg-gold-50 p-5 ring-1 ring-brand-gold-soft/60 dark:bg-brand-gold/10">
              <p className="font-semibold text-ink dark:text-foreground">Ada kendala kamar?</p>
              <a
                href={`https://wa.me/${kontak.whatsapp}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex h-10 items-center gap-2 rounded-full bg-brand-green-deep px-4 text-sm font-semibold text-white transition hover:bg-brand-green-night"
              >
                <MessageCircle className="size-4" aria-hidden />
                Hubungi {kontak.nama}
              </a>
            </div>
          )}
        </div>

        <div className={`rounded-3xl px-2 md:px-4 ${glass}`}>
          <Accordion defaultValue={info[0] ? [info[0].judul] : []}>
            {info.map((item) => {
              const Icon = ikonInfo(item.judul);
              return (
                <AccordionItem key={item.judul} value={item.judul} className="border-line/70">
                  <AccordionTrigger className="items-center gap-3 px-3 py-5 text-base font-semibold hover:no-underline">
                    <span className="flex flex-1 items-center gap-3">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-green-100 text-brand-green-deep dark:bg-white/10 dark:text-brand-gold-soft">
                        <Icon className="size-5" aria-hidden />
                      </span>
                      {item.judul}
                    </span>
                  </AccordionTrigger>
                  <AccordionContent className="px-3 pl-16 text-ink-muted">{item.isi}</AccordionContent>
                </AccordionItem>
              );
            })}
          </Accordion>
        </div>
      </section>
    </div>
  );
}
