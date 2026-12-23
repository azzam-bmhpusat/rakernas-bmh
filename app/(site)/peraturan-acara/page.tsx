import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BedDouble,
  CalendarCheck,
  ChevronRight,
  Clock,
  DoorOpen,
  FileText,
  HeartPulse,
  IdCard,
  Images,
  ListChecks,
  MessagesSquare,
  PhoneOff,
  Pill,
  PowerOff,
  Presentation,
  ScrollText,
  Shirt,
  Sparkles,
  Stethoscope,
  Users,
  Utensils,
  type LucideIcon,
} from "lucide-react";
import { SiteFooter } from "@/components/rakernas/site-footer";
import { EVENT_INFO, PUBLIKASI_MENU } from "@/content/rakernas";
import { getEventSettings } from "@/lib/event-settings-server";
import { buildSocialMetadata } from "@/lib/og-metadata";

export const instant = false;

const TITLE = "Peraturan Mengikuti Acara";

export const metadata: Metadata = {
  title: TITLE,
  description: `Tata tertib yang wajib dipatuhi seluruh peserta ${EVENT_INFO.title}.`,
  ...buildSocialMetadata({ title: TITLE, path: "/peraturan-acara" }),
};

const RULES: { icon: LucideIcon; title: string; description: string; items?: string[] }[] = [
  {
    icon: CalendarCheck,
    title: "Check-in hotel",
    description:
      "Peserta wajib melakukan check-in di hotel pada hari Selasa, 8 Desember 2026, pukul 10.00-12.00 WIB. Bagi peserta yang tiba lebih awal (H-1), panitia menyediakan tempat transit di Wisma DPP Hidayatullah.",
  },
  {
    icon: ListChecks,
    title: "Ikuti seluruh rangkaian acara",
    description:
      "Peserta wajib mengikuti seluruh rangkaian acara Rapat Kerja, mulai dari pembukaan hingga penutupan, dan memanfaatkan fasilitas yang telah disediakan oleh panitia.",
  },
  {
    icon: MessagesSquare,
    title: "Aktif berdiskusi",
    description:
      "Peserta diharapkan aktif dalam sesi diskusi serta menyimak dan memperhatikan penyampaian materi dengan saksama.",
  },
  {
    icon: IdCard,
    title: "Bersepatu, rapi & memakai ID card",
    description:
      "Peserta wajib memakai sepatu, mengenakan pakaian rapi sesuai ketentuan, dan menggunakan ID Card Rapat Kerja setiap saat selama berada di area acara.",
  },
  {
    icon: PhoneOff,
    title: "Tanpa alat komunikasi",
    description: "Peserta tidak diperkenankan menggunakan alat komunikasi selama mengikuti kegiatan di ruang acara.",
  },
  {
    icon: Shirt,
    title: "Ketentuan pakaian",
    description: "Ketentuan pakaian selama acara:",
    items: [
      "Hari 1 (Selasa, 8 Desember 2026): kemeja lengan panjang + jas + songkok nasional.",
      "Hari 2 (Rabu, 9 Desember 2026): baju koko + songkok nasional.",
      "Hari 3 (Kamis, 10 Desember 2026): batik lengan panjang + songkok nasional.",
      "Sholat Subuh: baju koko + peci.",
      "Olahraga: celana training atau celana olahraga dan kaos.",
    ],
  },
  {
    icon: Clock,
    title: "Tepat waktu & absensi",
    description:
      "Peserta wajib hadir tepat waktu atau lebih awal dan melakukan absensi kehadiran sebelum memasuki ruangan acara.",
  },
  {
    icon: HeartPulse,
    title: "Menjaga kesehatan",
    description:
      "Peserta wajib menjaga kesehatan dengan cukup istirahat, asupan gizi seimbang, dan melaksanakan kegiatan GNH (Gerakan Nawafil Hidayatullah).",
  },
  {
    icon: Pill,
    title: "Membawa obat pribadi",
    description: "Peserta membawa obat-obatan pribadi.",
  },
  {
    icon: Activity,
    title: "Hindari aktivitas berlebihan",
    description: "Peserta harus menghindari aktivitas berlebihan yang dapat menurunkan kondisi kesehatan (drop).",
  },
  {
    icon: Stethoscope,
    title: "Lapor jika sakit",
    description: "Jika merasa sakit atau membutuhkan obat, peserta wajib segera melapor kepada panitia.",
  },
  {
    icon: BedDouble,
    title: "Menempati kamar sesuai pembagian",
    description: "Peserta wajib menempati kamar sesuai pembagian yang telah ditentukan oleh panitia.",
  },
  {
    icon: DoorOpen,
    title: "Izin meninggalkan area",
    description:
      "Jika ada keperluan mendesak yang mengharuskan peserta meninggalkan area Rapat Kerja, peserta wajib memberitahu dan meminta izin kepada panitia.",
  },
  {
    icon: Users,
    title: "Sholat berjama’ah",
    description:
      "Peserta wajib sholat berjama’ah di tempat yang telah ditentukan oleh panitia dan mengikuti kegiatan setelah sholat.",
  },
  {
    icon: Sparkles,
    title: "Menjaga kebersihan",
    description:
      "Peserta wajib menjaga kebersihan di area Rapat Kerja, termasuk ruang rapat, kamar, dan lingkungan sekitar.",
  },
  {
    icon: PowerOff,
    title: "Hemat sumber daya",
    description:
      "Peserta wajib berhemat dalam menggunakan sumber daya dan memastikan air, listrik, AC, serta perangkat elektronik lainnya dalam keadaan OFF ketika tidak digunakan.",
  },
  {
    icon: Utensils,
    title: "Makan secukupnya",
    description:
      "Saat makan, peserta wajib mengambil secukupnya sesuai kebutuhan untuk menghindari kemubaziran dan menjaga efisiensi.",
  },
];

const PUBLIKASI_ICONS: Record<string, LucideIcon> = {
  "/publikasi/foto-galeri-kegiatan": Images,
  "/publikasi/materi-presentasi-rakernas": Presentation,
  "/publikasi/notula-rapat": FileText,
};

/** Tata tertib peserta + pintasan ke halaman publikasi. */
export default async function PeraturanAcaraPage() {
  const settings = await getEventSettings();

  return (
    <>
      <main className="min-w-0 flex-1 bg-surface">
        <header className="relative isolate overflow-hidden bg-brand-green-night text-white lg:min-h-[480px]">
          <Image src="/galeri-fasilitas-hotel/kamar.jpg" alt="" fill priority sizes="100vw" className="-z-20 object-cover" />
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-linear-to-b from-brand-green-night/60 to-brand-green-night/95 lg:bg-linear-to-r lg:from-brand-green-night/95 lg:via-brand-green-night/80 lg:via-55% lg:to-brand-green-night/35" />
          <div className="site-container flex flex-col items-start gap-3.5 pt-[calc(96px+env(safe-area-inset-top))] pb-10 lg:gap-[22px] lg:pt-[calc(150px+env(safe-area-inset-top))]">
            <nav aria-label="Breadcrumb" className="hidden items-center gap-2 text-[13px] text-white/70 lg:flex">
              <Link href="/" className="hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-gold">Beranda</Link>
              <ChevronRight aria-hidden="true" className="size-3.5" />
              <span aria-current="page">{TITLE}</span>
            </nav>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-gold/40 bg-brand-gold/15 px-3 py-[5px] text-[11px] font-semibold tracking-[1.6px] text-brand-gold-soft lg:gap-2 lg:px-3.5 lg:py-1.5 lg:text-xs">
              <ScrollText aria-hidden="true" className="size-3.5 lg:size-4" />
              TATA TERTIB
            </span>
            <h1 className="font-heading text-[30px]/[1.2] font-bold lg:text-[56px]">{TITLE}</h1>
            <p className="max-w-[620px] text-sm/[1.6] text-white/85 lg:text-[17px]">
              Demi kelancaran dan kekhidmatan Rapat Kerja BMH 2027, seluruh peserta diharapkan mematuhi peraturan berikut.
            </p>
          </div>
        </header>

        <div className="site-container space-y-8 pt-5 pb-12 lg:space-y-12 lg:pt-10 lg:pb-[104px]">
          <section aria-labelledby="peraturan-title" className="rounded-[20px] border border-line bg-white p-5 lg:rounded-[28px] lg:p-8 xl:p-12">
            <h2 id="peraturan-title" className="font-heading text-[17px]/[1.4] font-bold text-primary lg:text-xl">Tata Tertib Peserta</h2>
            <ol className="mt-5 grid gap-3 md:grid-cols-2 lg:mt-7 lg:gap-4 xl:grid-cols-3">
              {RULES.map(({ icon: Icon, title, description, items }, index) => (
                <li
                  key={title}
                  className={`flex min-w-0 flex-col items-start gap-2.5 rounded-[14px] border border-line bg-surface p-4 lg:p-5${items ? " md:col-span-2 xl:col-span-3" : ""}`}
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="flex size-9 items-center justify-center rounded-[10px] border border-line bg-white text-brand-green-text">
                      <Icon aria-hidden="true" className="size-[17px]" />
                    </span>
                    <span aria-hidden="true" className="flex size-7 items-center justify-center rounded-full bg-secondary text-xs font-bold text-primary">{index + 1}</span>
                  </div>
                  <h3 className="text-sm font-bold text-ink lg:text-[15px]">{title}</h3>
                  <p className="text-[13px]/[1.6] text-ink-muted lg:text-sm/[1.6]">{description}</p>
                  {items && (
                    <ol className="list-[lower-alpha] space-y-1 pl-5 text-[13px]/[1.6] text-ink-muted marker:font-semibold marker:text-primary lg:text-sm/[1.6]">
                      {items.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ol>
                  )}
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="publikasi-title" className="space-y-4">
            <h2 id="publikasi-title" className="font-heading text-[17px]/[1.4] font-bold text-primary lg:text-xl">Akses Publikasi Acara</h2>
            <div className="grid gap-3 md:grid-cols-3 lg:gap-4">
              {PUBLIKASI_MENU.map(({ label, href }) => {
                const Icon = PUBLIKASI_ICONS[href] ?? FileText;
                return (
                  <Link
                    key={href}
                    href={href}
                    className="group flex min-h-11 items-center gap-3 rounded-[18px] bg-brand-green-night p-5 text-white transition-colors hover:bg-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
                  >
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-gold text-brand-green-night">
                      <Icon aria-hidden="true" className="size-5" />
                    </span>
                    <span className="flex-1 text-sm font-semibold">{label}</span>
                    <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-brand-gold transition-transform group-hover:translate-x-0.5" />
                  </Link>
                );
              })}
            </div>
          </section>
        </div>
      </main>
      <SiteFooter settings={settings} />
    </>
  );
}
