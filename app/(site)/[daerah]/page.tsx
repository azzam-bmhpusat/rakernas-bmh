import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  BedDouble,
  CalendarClock,
  Images,
  LogIn,
  Monitor,
  NotebookPen,
  Presentation,
  UserCheck,
} from "lucide-react";
import { HeroSection } from "@/components/rakernas/hero";
import { CountdownSection } from "@/components/rakernas/countdown";
import { RundownSection } from "@/components/rakernas/rundown-tabs";
import { LocationSection } from "@/components/rakernas/location-section";
import { InvitedGuestsSection } from "@/components/rakernas/invited-guests-section";
import { SiteFooter } from "@/components/rakernas/site-footer";
import { Reveal } from "@/components/motion/reveal";
import { Skeleton } from "@/components/ui/skeleton";
import { getEventSettings } from "@/lib/event-settings-server";
import { getRundownDays } from "@/lib/content/server";
import { formatEventDateRange } from "@/lib/event-settings";
import { PUSAT_SLUG, tenantDisplayPath, tenantFormPath } from "@/lib/tenant";
import { getTenantBySlug } from "@/lib/tenant-server";
import { buildSocialMetadata } from "@/lib/og-metadata";

export const instant = false;

interface DaerahPageProps {
  params: Promise<{ daerah: string }>;
}

export async function generateMetadata({ params }: DaerahPageProps): Promise<Metadata> {
  const { daerah } = await params;
  const slug = daerah.trim().toLowerCase();
  if (slug === PUSAT_SLUG) return {};

  const tenant = await getTenantBySlug(slug);
  if (!tenant) return { title: "Daerah Tidak Ditemukan" };

  const settings = await getEventSettings(tenant.id);
  const title = settings.eventName ?? `Rapat Kerja ${tenant.nama}`;
  return {
    title: { absolute: `${title} | ${tenant.nama}` },
    description: `${title} — ${tenant.nama}. ${formatEventDateRange(settings.startsAt)} di ${settings.venueName}.`,
    ...buildSocialMetadata({ title, path: `/${tenant.slug}` }),
  };
}

function RegionalHomeSkeleton() {
  return (
    <main className="flex-1 w-full">
      <div className="site-container space-y-8 py-28">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-16 w-3/4" />
        <Skeleton className="h-64 w-full rounded-3xl" />
      </div>
    </main>
  );
}

async function RegionalHomeContent({ params }: DaerahPageProps) {
  await connection();
  const { daerah } = await params;
  const slug = daerah.trim().toLowerCase();
  if (slug === PUSAT_SLUG) redirect("/");

  const tenant = await getTenantBySlug(slug);
  if (!tenant) notFound();

  const [settings, rundownDays] = await Promise.all([
    getEventSettings(tenant.id),
    getRundownDays(tenant.id).catch(() => []),
  ]);
  const eventTitle = settings.eventName ?? `Rapat Kerja ${tenant.nama}`;
  const themeText = tenant.kota
    ? `Portal Resmi Kehadiran & Informasi Rapat · ${tenant.nama} (${tenant.kota})`
    : `Portal Resmi Kehadiran & Informasi Rapat · ${tenant.nama}`;

  const quickLinks = [
    {
      href: "/login",
      title: "Login Peserta & Admin",
      desc: "Masuk ke akun Anda untuk melihat QR absen pribadi dan profil.",
      icon: LogIn,
    },
    {
      href: tenantFormPath(tenant.slug),
      title: "Formulir Data Peserta",
      desc: "Lengkapi data kehadiran dan kontak peserta daerah.",
      icon: UserCheck,
    },
    {
      href: "/informasi-kamar-hotel",
      title: "Informasi Kamar",
      desc: "Lihat pembagian kamar dan info penginapan peserta.",
      icon: BedDouble,
    },
    {
      href: "/kedatangan-peserta",
      title: "Kedatangan Peserta",
      desc: "Pantau jadwal kedatangan peserta di wilayah Anda.",
      icon: CalendarClock,
    },
    {
      href: "/publikasi/materi-presentasi-rakernas",
      title: "Materi Presentasi",
      desc: "Unduh file PDF/PPTX dari narasumber rapat.",
      icon: Presentation,
    },
    {
      href: "/publikasi/notula-rapat",
      title: "Notula & Keputusan",
      desc: "Baca ringkasan hasil rapat dan keputusan kunci.",
      icon: NotebookPen,
    },
    {
      href: "/publikasi/foto-galeri-kegiatan",
      title: "Foto Galeri Kegiatan",
      desc: "Dokumentasi foto dan unggahan peserta kegiatan.",
      icon: Images,
    },
    {
      href: tenantDisplayPath(tenant.slug, "display"),
      title: "Videotron Kehadiran",
      desc: "Layar monitor kehadiran realtime khusus wilayah ini.",
      icon: Monitor,
      external: true,
    },
  ];

  return (
    <>
      <main className="flex-1 w-full overflow-x-clip">
        <HeroSection
          settings={settings}
          eyebrow={tenant.nama}
          title={eventTitle}
          theme={themeText}
        />

        <section
          id="countdown"
          className="scroll-mt-20 bg-[#F4F8F7] py-11 lg:py-[88px]"
          aria-label="Hitung Mundur Acara"
        >
          <Reveal>
            <CountdownSection target={settings.startsAt} endsAt={settings.endsAt} />
          </Reveal>
        </section>

        {rundownDays.length > 0 && (
          <section
            id="rundown"
            className="scroll-mt-20 bg-white py-14 lg:py-[104px]"
            aria-label="Rundown Acara"
          >
            <Reveal>
              <RundownSection
                startsAt={settings.startsAt}
                days={rundownDays}
                subtitle={`Jadwal lengkap ${rundownDays.length} hari kegiatan ${eventTitle}`}
              />
            </Reveal>
          </section>
        )}

        <section
          id="akses-cepat"
          className="scroll-mt-20 bg-white py-14 lg:py-[96px]"
          aria-label="Layanan Peserta"
        >
          <Reveal>
            <div className="site-container space-y-8">
              <div className="mx-auto max-w-2xl space-y-2 text-center">
                <p className="text-[11px] font-semibold tracking-[2px] text-[#1E7F62] uppercase md:text-xs md:tracking-[2.4px]">
                  {tenant.nama}
                </p>
                <h2 className="font-heading text-[28px] font-bold text-primary md:text-[38px]">
                  Informasi &amp; Layanan Rapat
                </h2>
                <p className="text-sm text-[#4F7A72] md:text-base">
                  Akses cepat seluruh fitur peserta, publikasi, dan monitor kehadiran untuk {tenant.nama}.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {quickLinks.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      target={item.external ? "_blank" : undefined}
                      rel={item.external ? "noopener noreferrer" : undefined}
                      className="group flex flex-col gap-3 rounded-2xl border border-line bg-[#F4F8F7]/60 p-5 transition-all hover:-translate-y-0.5 hover:border-brand-green/40 hover:bg-white hover:shadow-md"
                    >
                      <span className="flex size-11 items-center justify-center rounded-xl bg-green-100 text-brand-green-deep transition-colors group-hover:bg-primary group-hover:text-white">
                        <Icon className="size-5" aria-hidden="true" />
                      </span>
                      <div className="space-y-1">
                        <h3 className="font-heading text-base font-bold text-primary">{item.title}</h3>
                        <p className="text-xs leading-relaxed text-ink-muted">{item.desc}</p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          </Reveal>
        </section>

        <section
          id="lokasi"
          className="scroll-mt-20 bg-[#F4F8F7] py-14 lg:py-[104px]"
          aria-label="Lokasi Acara"
        >
          <Reveal>
            <LocationSection settings={settings} />
          </Reveal>
        </section>

        <section
          id="tamu-undangan"
          className="scroll-mt-20 bg-[#F4F8F7] py-14 lg:py-[104px]"
          aria-label="Pencarian Peserta Terdaftar"
        >
          <Reveal>
            <InvitedGuestsSection daerahSlug={tenant.slug} />
          </Reveal>
        </section>
      </main>

      <SiteFooter
        contentClassName="pt-14 lg:pt-20 lg:pb-9"
        settings={settings}
        showNav={false}
      />
    </>
  );
}

export default function DaerahHomePage(props: DaerahPageProps) {
  return (
    <Suspense fallback={<RegionalHomeSkeleton />}>
      <RegionalHomeContent {...props} />
    </Suspense>
  );
}
