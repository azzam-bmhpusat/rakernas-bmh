import type { Metadata } from "next";
import { Suspense } from "react";
import Image from "next/image";
import { EVENT_INFO, SITE_METADATA, INVITED_GUESTS_CONTENT, HADROH_TEAM } from "@/content/rakernas";
import { HeroSection } from "@/components/rakernas/hero";
import { CountdownSection } from "@/components/rakernas/countdown";
import { RundownSkeleton, RundownSlot } from "@/components/rakernas/rundown-slot";
import { DresscodeSection } from "@/components/rakernas/dresscode-carousel";
import { LocationSection } from "@/components/rakernas/location-section";
import { TransportSection } from "@/components/rakernas/transport-accordion";
import { LodgingArrivalsSlot } from "@/components/rakernas/lodging-arrivals-slot";
import { InvitedGuestsSection } from "@/components/rakernas/invited-guests-section";
import { SiteFooter } from "@/components/rakernas/site-footer";
import { Reveal } from "@/components/motion/reveal";
import { getEventSettings } from "@/lib/event-settings-server";
import { getDresscodeContent, getVenueShowcaseContent } from "@/lib/content/server";
import { formatEventDateRange } from "@/lib/event-settings";
import { buildSocialMetadata } from "@/lib/og-metadata";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getEventSettings();
  return {
    title: {
      absolute: SITE_METADATA.title,
    },
    description: `${EVENT_INFO.title}. ${formatEventDateRange(settings)} di ${settings.venueName}. ${settings.venueAddress}`,
    // Preview link: hanya judul + tema (tanpa tanggal/lokasi)
    ...buildSocialMetadata({ path: "/" }),
  };
}

export default async function HomePage() {
  const [settings, dresscode, venueShowcase] = await Promise.all([
    getEventSettings(),
    getDresscodeContent(),
    getVenueShowcaseContent(),
  ]);
  return (
    <>
      {/* S0 — Header (Sticky) ada di app/(site)/layout.tsx */}
      <main className="flex-1 w-full overflow-x-clip">
        {/* S1 — Hero minimalis dengan tema terang */}
        <HeroSection settings={settings} />

        {/* S2 — Hitung Mundur dengan tema gelap */}
        <section
          id="countdown"
          className="bg-surface scroll-mt-20 py-11 lg:py-[88px]"
          aria-label="Hitung Mundur Acara"
        >
          <Reveal><CountdownSection target={settings.startsAt} endDate={settings.endDate} endsAt={settings.endsAt} /></Reveal>
        </section>

        {/* S3 — Rundown Acara */}
        <section
          id="rundown"
          className="bg-white scroll-mt-20 py-14 lg:py-[104px]"
          aria-label="Rundown Acara"
        >
          <Reveal>
            <Suspense fallback={<RundownSkeleton />}>
              <RundownSlot startsAt={settings.startsAt} endDate={settings.endDate} />
            </Suspense>
          </Reveal>
        </section>

        {/* S3b — Tim Hadroh */}
        <section
          id="hadroh"
          className="bg-surface scroll-mt-20 py-14 lg:py-[88px]"
          aria-label={HADROH_TEAM.title}
        >
          <Reveal>
            <div className="site-container flex flex-col gap-5 md:flex-row md:items-center md:gap-10 lg:gap-14">
              <div className="relative h-[220px] w-full shrink-0 overflow-hidden rounded-[20px] md:h-[260px] md:w-[46%] lg:h-[300px] lg:w-[440px] lg:rounded-3xl">
                <Image
                  src="/rakernas/tim-hadroh-shoutul-hidayah.webp"
                  alt="Ilustrasi tim hadroh santri sedang tampil dengan rebana"
                  fill
                  sizes="(min-width: 1024px) 440px, (min-width: 768px) 46vw, 100vw"
                  className="object-cover"
                />
              </div>
              <div className="flex flex-1 flex-col gap-2 lg:gap-3.5">
                <p className="text-[11px] font-semibold tracking-[2px] text-brand-green-text uppercase lg:text-xs lg:tracking-[2.4px]">
                  Pengisi Acara
                </p>
                <h2 className="font-heading text-[28px] font-bold text-primary lg:text-[40px]">{HADROH_TEAM.title}</h2>
                <p className="font-heading text-lg font-semibold text-brand-gold-text lg:text-2xl">{HADROH_TEAM.name}</p>
                <p className="text-[15px]/6 text-ink-muted lg:text-[17px]/[27px]">{HADROH_TEAM.description}</p>
              </div>
            </div>
          </Reveal>
        </section>

        {/* S4 — Dress Code */}
        {dresscode.items.length > 0 && (
          <section
            id="dresscode"
            className="bg-white scroll-mt-20 py-12 lg:py-[120px]"
            aria-label="Dress Code"
          >
            <Reveal>
              <DresscodeSection items={dresscode.items} note={dresscode.note} />
            </Reveal>
          </section>
        )}

        {/* S5 — Lokasi Rapat Kerja */}
        <section
          id="lokasi"
          className="bg-surface scroll-mt-20 py-14 lg:py-[104px]"
          aria-label="Lokasi Rapat Kerja"
        >
          <Reveal>
            <LocationSection
              settings={settings}
              facilityTitle={venueShowcase.facilityTitle}
              facilities={venueShowcase.facilities}
              exploreTitle={venueShowcase.exploreTitle}
              exploreSubtitle={venueShowcase.exploreSubtitle}
              exploreItems={venueShowcase.exploreItems}
              showJamRamai={venueShowcase.showJamRamai}
            />
          </Reveal>
        </section>

        {/* S6 — Info Transportasi */}
        <section
          id="transportasi"
          className="relative overflow-hidden bg-surface scroll-mt-20 py-14 lg:py-[104px]"
          aria-label="Info Transportasi"
        >
          <Reveal>
            <TransportSection
              venueName={settings.venueName}
              venueAddress={settings.venueAddress}
              mapsUrl={settings.mapsUrl}
              lodgingAction={<Suspense fallback={null}><LodgingArrivalsSlot /></Suspense>}
            />
          </Reveal>
        </section>

        {/* S7 — Pencarian Tamu Undangan */}
        <section
          id="tamu-undangan"
          className="bg-surface scroll-mt-20 py-14 lg:py-[104px]"
          aria-label={INVITED_GUESTS_CONTENT.title}
        >
          <Reveal><InvitedGuestsSection /></Reveal>
        </section>
      </main>

      {/* S8 — Footer */}
      <SiteFooter
        contentClassName="pt-14 lg:pt-20 lg:pb-9"
        settings={settings}
      />
    </>
  );
}
