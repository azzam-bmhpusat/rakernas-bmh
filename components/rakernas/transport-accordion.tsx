"use client";

import { useState, type ReactNode } from "react";
import Image from "next/image";
import { Bus, Car, Footprints, MapPin, Navigation, Plane, Ruler, Star, TrainFront } from "lucide-react";
import { cn } from "cn";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { TRANSPORT_DATA, type TransportItem } from "@/content/rakernas";
import { DEFAULT_EVENT_SETTINGS } from "@/lib/event-settings";
import { buildTransportDirectionsUrl } from "@/lib/transport-directions";
import { Reveal, RevealItem, RevealStagger } from "@/components/motion/reveal";

function getStopIcon(iconType: TransportItem["icon"]) {
  if (iconType === "train") return TrainFront;
  return iconType === "plane" ? Plane : Bus;
}

type Filter = "all" | TransportItem["icon"];
const FILTERS: { value: Filter; label: string; icon?: typeof Bus }[] = [
  { value: "all", label: "Semua" },
  { value: "bus", label: "Bus / TJ", icon: Bus },
  { value: "train", label: "Kereta / MRT", icon: TrainFront },
  { value: "plane", label: "Pesawat", icon: Plane },
];

const ITEMS = TRANSPORT_DATA.items.map((item, index) => ({ item, value: `origin-${index}` }));

export function TransportSection({
  venueName = TRANSPORT_DATA.destination.name,
  venueAddress = TRANSPORT_DATA.destination.address,
  mapsUrl = DEFAULT_EVENT_SETTINGS.mapsUrl,
  lodgingAction,
}: { venueName?: string; venueAddress?: string; mapsUrl?: string; lodgingAction?: ReactNode } = {}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [open, setOpen] = useState<string[]>(["origin-0"]);
  const visible = ITEMS.filter(({ item }) => filter === "all" || item.icon === filter);

  return (
    <div className="site-container relative">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
        <Reveal className="flex max-w-[560px] flex-col gap-2 lg:gap-3">
          <p className="text-[11px] font-semibold tracking-[2px] text-brand-green-text uppercase lg:text-xs lg:tracking-[2.4px]">
            {TRANSPORT_DATA.badge}
          </p>
          <h2 className="font-heading text-[28px] font-bold text-primary lg:text-[40px]">{TRANSPORT_DATA.title}</h2>
          <p className="text-sm/[22px] text-ink-muted lg:text-base/[24px]">{TRANSPORT_DATA.description}</p>
        </Reveal>
        <div
          role="group"
          aria-label="Saring jenis transportasi"
          className="grid min-w-0 grid-cols-2 gap-2 md:flex md:w-fit md:shrink-0 md:gap-1.5 md:rounded-full md:border md:border-white/80 md:bg-white/80 md:p-1.5 md:shadow-[0_8px_24px_#04362F14] md:backdrop-blur-md"
        >
          {FILTERS.map(({ value, label, icon: Icon }) => {
            const active = filter === value;
            return (
              <Button
                key={value}
                type="button"
                variant={active ? "brand" : "ghost"}
                aria-pressed={active}
                onClick={() => setFilter(value)}
                className={cn(
                  "min-h-11 min-w-0 shrink-0 gap-1.5 rounded-full px-3.5 text-[13px] font-semibold whitespace-nowrap md:min-h-9 md:justify-start",
                  active
                    ? "border-transparent shadow-[0_4px_12px_#09504640]"
                    : "bg-white text-ink ring-1 ring-line hover:bg-secondary/60 hover:text-primary md:bg-transparent md:ring-0",
                )}
              >
                {Icon && <Icon aria-hidden="true" className="size-3.5 shrink-0" />}
                {label}
              </Button>
            );
          })}
        </div>
      </div>

      <div className="mt-6 grid gap-5 lg:mt-12 lg:grid-cols-[420px_minmax(0,1fr)] lg:items-start lg:gap-10">
        {/* Kolom kanan: timeline titik kedatangan */}
        <div className="min-w-0 lg:col-start-2 lg:row-start-1">
          <RevealStagger key={filter} stagger={0.06}>
            <Accordion value={open} onValueChange={(v) => setOpen(v as string[])} className="relative flex flex-col gap-3">
              <span aria-hidden="true" className="absolute top-6 bottom-6 left-[21px] hidden w-px bg-line sm:block" />
              {visible.map(({ item, value }, index) => {
                const Icon = getStopIcon(item.icon);
                const isOpen = open.includes(value);
                const nearest = value === "origin-0";
                return (
                  <RevealItem key={value} y={16}>
                    <div className="flex gap-4">
                      <span
                        className={cn(
                          "relative z-10 mt-3 hidden size-11 shrink-0 items-center justify-center rounded-full ring-4 ring-surface sm:flex",
                          isOpen ? "bg-linear-to-b from-brand-green-deep to-brand-green-night text-brand-gold" : "bg-secondary text-primary",
                        )}
                      >
                        <Icon aria-hidden="true" className="size-5" />
                      </span>
                      <AccordionItem
                        value={value}
                        className={cn(
                          "min-w-0 flex-1 rounded-[18px] border bg-white px-4 shadow-[0_4px_14px_-6px_#04362F1F] transition-colors md:px-5",
                          isOpen ? "border-brand-green-text/40 bg-[#FBFEFC]" : "border-line",
                        )}
                      >
                        <AccordionTrigger className="min-h-11 items-center gap-3 py-4 text-left hover:no-underline">
                          <span className="flex min-w-0 flex-1 flex-col gap-1">
                            {nearest && index === 0 && (
                              <span className="inline-flex w-fit items-center gap-1 rounded-full bg-brand-gold px-2 py-0.5 text-[10px] font-bold tracking-[1px] text-brand-green-night uppercase">
                                <Star aria-hidden="true" className="size-3 fill-current" />
                                Paling dekat
                              </span>
                            )}
                            <span className="font-heading text-[15px] font-semibold text-ink md:text-base">{item.name}</span>
                            <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] font-normal text-ink-muted md:text-sm">
                              <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-[12px] font-semibold text-brand-green-text tabular-nums">
                                <Ruler aria-hidden="true" className="size-3" />
                                <span className="sr-only">Jarak ke hotel </span>
                                {item.distance}
                              </span>
                              {item.accessInfo}
                            </span>
                          </span>
                          <span className="hidden shrink-0 rounded-full bg-gold-50 px-3 py-1 text-[13px] font-semibold text-brand-gold-text tabular-nums sm:inline">
                            {item.estimatedFare}
                          </span>
                        </AccordionTrigger>
                        <AccordionContent className="pb-4">
                          <span className="mb-3 inline-flex rounded-full bg-gold-50 px-3 py-1 text-[13px] font-semibold text-brand-gold-text tabular-nums sm:hidden">
                            {item.estimatedFare}
                          </span>
                          <p className="text-sm/[22px] text-ink-muted md:text-[15px]/[24px]">{item.description}</p>
                          <p className="mt-2 text-[13px] text-ink-muted">
                            <span className="font-semibold text-ink">{item.transportMode}</span> · {item.distanceInfo}
                          </p>
                          {item.publicTransit && item.publicTransit.length > 0 && (
                            <div className="mt-4 flex flex-col gap-2.5">
                              <p className="text-sm font-semibold text-ink">Transportasi umum</p>
                              <div className={cn("grid gap-2.5", item.publicTransit.length > 1 && "md:grid-cols-2")}>
                                {item.publicTransit.map((option) => (
                                  <div key={option.title} className="flex flex-col gap-2 rounded-2xl border border-line bg-white p-3">
                                    <p className="font-heading text-sm font-semibold text-ink">{option.title}</p>
                                    <p className="w-fit rounded-full bg-gold-50 px-2.5 py-0.5 text-[12px] font-semibold text-brand-gold-text">
                                      {option.summary}
                                    </p>
                                    <ol className="flex flex-col gap-2">
                                      {option.steps.map((step, stepIndex) => (
                                        <li key={step} className="flex gap-2 text-[13px]/[20px] text-ink-muted">
                                          <span
                                            aria-hidden="true"
                                            className="mt-px grid size-5 shrink-0 place-items-center rounded-full bg-secondary text-[11px] font-bold text-brand-green-text"
                                          >
                                            {stepIndex + 1}
                                          </span>
                                          <span>{step}</span>
                                        </li>
                                      ))}
                                    </ol>
                                  </div>
                                ))}
                              </div>
                              {item.publicTransitTip && <p className="text-[13px] text-ink-muted">{item.publicTransitTip}</p>}
                            </div>
                          )}
                          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                            {/* Tombol jalan kaki hanya untuk titik < 500 m dari hotel. */}
                            {item.withinWalkingDistance && (
                              <a
                                href={buildTransportDirectionsUrl(item, "walking")}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`Jalan kaki dari ${item.name} ke ${TRANSPORT_DATA.destination.name} di Google Maps`}
                                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-linear-to-b from-brand-green-deep to-brand-green-night px-5 text-sm font-semibold text-white transition-[filter] hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                              >
                                <Footprints aria-hidden="true" className="size-4" />
                                {TRANSPORT_DATA.walkingLinkLabel}
                              </a>
                            )}
                            <a
                              href={buildTransportDirectionsUrl(item, "driving")}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Rute berkendara dari ${item.name} ke ${TRANSPORT_DATA.destination.name} di Google Maps`}
                              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-line bg-white px-5 text-sm font-semibold text-primary transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              <Car aria-hidden="true" className="size-4" />
                              {TRANSPORT_DATA.drivingLinkLabel}
                            </a>
                          </div>
                        </AccordionContent>
                      </AccordionItem>
                    </div>
                  </RevealItem>
                );
              })}
            </Accordion>
          </RevealStagger>
          <p className="mt-4 text-[13px] text-ink-muted sm:pl-[60px]">
            Waktu perjalanan dan harga merupakan perkiraan dan dapat berubah.
          </p>
        </div>

        {/* Kolom kiri: tujuan akhir + info transit */}
        <Reveal className="flex flex-col gap-5 lg:sticky lg:top-28 lg:col-start-1 lg:row-start-1">
          <div className="flex flex-col gap-4 rounded-3xl border border-white bg-white p-3.5 shadow-[0_12px_32px_-12px_#04362F33]">
            <div className="relative h-[200px] overflow-hidden rounded-[18px] lg:h-[240px]">
              <Image
                src="/galeri-fasilitas-hotel/kamar.jpg"
                alt={`Kamar ${venueName}`}
                fill
                sizes="(min-width: 1024px) 392px, 100vw"
                className="object-cover"
              />
              <span className="absolute bottom-3 left-3 inline-flex items-center gap-2 rounded-full bg-white/85 py-1.5 pr-3.5 pl-1.5 text-[13px] font-semibold text-brand-green-night shadow-md backdrop-blur-md">
                <span className="flex size-7 items-center justify-center rounded-full bg-brand-gold">
                  <MapPin aria-hidden="true" className="size-3.5" />
                </span>
                {venueName}
              </span>
            </div>
            <div className="flex flex-col gap-1 px-1">
              <p className="text-[11px] font-bold tracking-[1.4px] text-brand-green-text uppercase">Tujuan Akhir</p>
              <p className="text-sm/[22px] text-ink">{venueAddress}</p>
            </div>
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Buka ${venueName} di Google Maps (tab baru)`}
              className="flex min-h-12 items-center justify-between rounded-full bg-linear-to-b from-brand-green-deep to-brand-green-night py-1.5 pr-1.5 pl-5 text-sm font-semibold text-white shadow-[0_6px_16px_#09504640] transition-[filter] hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Buka di Google Maps
              <span className="flex size-9 items-center justify-center rounded-full bg-brand-gold text-brand-green-night">
                <Navigation aria-hidden="true" className="size-4" />
              </span>
            </a>
          </div>

          {lodgingAction}
        </Reveal>
      </div>
    </div>
  );
}
