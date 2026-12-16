"use client";

import * as React from "react";
import Image from "next/image";
import { cn } from "cn";
import { LOCATION_DATA, JAKARTA_EXPLORE_GALLERY, type GalleryItem } from "@/content/rakernas";
import { DEFAULT_EVENT_SETTINGS, type EventSettings } from "@/lib/event-settings";
import { LocationMap } from "@/components/rakernas/location-map";
import { JamRamaiChart } from "@/components/rakernas/jam-ramai-chart";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { useMediaQuery } from "@/hooks/use-media-query";
import { useLenis } from "lenis/react";
import { ArrowUpRight, ChevronLeft, ChevronRight, MapPin, ZoomIn } from "lucide-react";

export function LocationSection({
  settings = DEFAULT_EVENT_SETTINGS,
  facilityTitle = "Fasilitas Hotel",
  facilities = LOCATION_DATA.gallery,
  exploreTitle = "Jelajah Sekitar Blok M",
  exploreSubtitle = "Blok M, Jakarta Selatan",
  exploreItems = JAKARTA_EXPLORE_GALLERY,
  showJamRamai = true,
}: {
  settings?: EventSettings;
  facilityTitle?: string;
  facilities?: GalleryItem[];
  exploreTitle?: string;
  exploreSubtitle?: string;
  exploreItems?: GalleryItem[];
  showJamRamai?: boolean;
} = {}) {
  const mapsButton = (className: string) => (
    <a
      href={settings.mapsUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Buka ${settings.venueName} di Google Maps (tab baru)`}
      className={cn(
        "inline-flex min-h-[52px] items-center justify-between gap-3.5 rounded-full border border-[#ffffff2e] bg-[linear-gradient(180deg,#0b6355_0%,#04362f_100%)] py-2 pr-2 pl-6 text-base/[26px] font-semibold text-white no-underline shadow-[0_10px_24px_#09504640,inset_0_1px_0_#ffffff33] transition-[filter,transform] duration-200 ease-[ease] hover:brightness-[1.06] active:scale-[0.98] focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-primary motion-reduce:transition-none",
        className,
      )}
    >
      Buka di Google Maps
      <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-gold text-brand-green-night">
        <ArrowUpRight className="size-[18px]" />
      </span>
    </a>
  );

  return (
    <div className="site-container flex flex-col gap-5 lg:gap-12">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:gap-12">
        <div className="flex flex-col gap-3 lg:w-[460px] lg:shrink-0 lg:gap-5">
          <p className="text-[11px] font-semibold tracking-[2px] text-brand-green-text uppercase lg:text-xs lg:tracking-[2.4px]">
            {LOCATION_DATA.title}
          </p>
          <h2 className="font-heading text-[28px] font-bold text-primary lg:text-[40px]/[46px]">{settings.venueName}</h2>
          <p className="flex gap-2.5 text-sm/[22px] text-ink-muted lg:gap-3 lg:text-base/[26px]">
            <MapPin aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-brand-green-text" />
            {settings.venueAddress}
          </p>
          {mapsButton("hidden w-fit lg:inline-flex")}
        </div>
        <div className="min-w-0 flex-1 [&>div]:h-[220px] [&>div]:rounded-[20px] [&>div]:border-line md:[&>div]:h-[320px] lg:[&>div]:h-[400px] lg:[&>div]:rounded-3xl">
          <LocationMap location={settings} />
        </div>
        {mapsButton("w-full lg:hidden")}
      </div>

      {facilities.length > 0 && (
        <PhotoGallery
          title={facilityTitle}
          items={facilities}
          variant="portrait"
          detail="dialog"
          altSuffix={settings.venueName}
          dialogDescription={`Foto ${facilityTitle.toLowerCase()} ${settings.venueName}`}
        />
      )}

      {exploreItems.length > 0 && (
        <PhotoGallery
          title={exploreTitle}
          items={exploreItems}
          variant="landscape"
          detail="drawer"
          altSuffix={exploreSubtitle || settings.venueName}
          dialogDescription={exploreSubtitle ? `${exploreTitle} — ${exploreSubtitle}` : exploreTitle}
          showJamRamai={showJamRamai}
        />
      )}
    </div>
  );
}

/** Tautan pencarian Google Maps (format resmi Maps URLs) untuk satu tempat. */
function googleMapsSearchUrl(query: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

// Kelas Tailwind harus literal agar ikut ter-generate.
const GALLERY_VARIANTS = {
  portrait: {
    list: "lg:grid lg:grid-cols-5 lg:overflow-visible",
    item: "w-[150px] h-[200px] lg:w-auto lg:h-[300px]",
    aspect: "aspect-[3/4]",
    sizes: "(min-width: 1024px) 20vw, 150px",
    dialog: "w-[calc(100vw-2rem)] max-w-sm sm:max-w-sm",
    dialogImage: "object-cover",
    dialogSizes: "(max-width: 640px) 90vw, 384px",
  },
  landscape: {
    list: "",
    item: "w-[260px] h-[195px] lg:w-[360px] lg:h-[260px]",
    aspect: "aspect-[4/3]",
    sizes: "(min-width: 1024px) 360px, 260px",
    dialog: "w-[calc(100vw-2rem)] max-w-3xl sm:max-w-3xl",
    dialogImage: "object-cover",
    dialogSizes: "(max-width: 768px) 90vw, 768px",
  },
} as const;

export function PhotoGallery({
  title,
  items,
  variant,
  detail,
  altSuffix,
  dialogDescription,
  showJamRamai = false,
}: {
  title: string;
  items: GalleryItem[];
  variant: keyof typeof GALLERY_VARIANTS;
  /** Cara foto diperbesar: dialog di tengah, atau drawer dari bawah. */
  detail: "dialog" | "drawer";
  altSuffix: string;
  dialogDescription: string;
  /** Tampilkan grafik jam ramai di drawer. */
  showJamRamai?: boolean;
}) {
  const v = GALLERY_VARIANTS[variant];
  // Foto terakhir tetap disimpan saat ditutup agar isi tidak hilang selama animasi keluar.
  const [selectedPhoto, setSelectedPhoto] = React.useState<GalleryItem | null>(null);
  const [open, setOpen] = React.useState(false);
  // Drawer dari kanan di laptop (breakpoint lg), dari bawah di HP/tablet.
  const isLaptop = useMediaQuery("(min-width: 1024px)");
  // Overlay terbuka: hentikan smooth scroll agar halaman di belakang tidak ikut bergeser.
  const lenis = useLenis();
  React.useEffect(() => {
    if (!open) return;
    lenis?.stop();
    return () => lenis?.start();
  }, [open, lenis]);
  const openPhoto = (photo: GalleryItem) => {
    setSelectedPhoto(photo);
    setOpen(true);
  };

  const listId = React.useId();
  const listRef = React.useRef<HTMLUListElement>(null);
  const [scrollState, setScrollState] = React.useState({ canPrev: false, canNext: false });

  React.useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const update = () => {
      const canPrev = list.scrollLeft > 1;
      const canNext = list.scrollLeft + list.clientWidth < list.scrollWidth - 1;
      setScrollState((prev) => (prev.canPrev === canPrev && prev.canNext === canNext ? prev : { canPrev, canNext }));
    };
    update();
    list.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(list);
    return () => {
      list.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, []);

  // Geser satu kartu: lebar kartu + gap, jadi ikut ukuran kartu di HP maupun laptop.
  const scrollByCard = (direction: 1 | -1) => {
    const list = listRef.current;
    const card = list?.firstElementChild as HTMLElement | null;
    if (!list || !card) return;
    const gap = parseFloat(getComputedStyle(list).columnGap) || 0;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    list.scrollBy({ left: direction * (card.offsetWidth + gap), behavior: reduceMotion ? "auto" : "smooth" });
  };

  const arrowButton =
    "size-11 rounded-full border-line bg-card text-primary hover:bg-muted disabled:opacity-40 disabled:hover:bg-card motion-reduce:transition-none lg:size-10";

  return (
    <>
      <div className="flex flex-col gap-3 lg:gap-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-heading text-[17px] font-semibold text-primary lg:text-xl">{title}</h3>
          {/* Panah hanya tampil bila kartu meluap (mis. galeri hotel di laptop berupa grid, jadi tersembunyi). */}
          {(scrollState.canPrev || scrollState.canNext) && (
            <div className="flex shrink-0 gap-2">
              <Button
                type="button"
                variant="outline"
                size="icon-lg"
                onClick={() => scrollByCard(-1)}
                disabled={!scrollState.canPrev}
                aria-label="Geser ke kiri"
                aria-controls={listId}
                className={arrowButton}
              >
                <ChevronLeft aria-hidden="true" className="size-[18px]" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon-lg"
                onClick={() => scrollByCard(1)}
                disabled={!scrollState.canNext}
                aria-label="Geser ke kanan"
                aria-controls={listId}
                className={arrowButton}
              >
                <ChevronRight aria-hidden="true" className="size-[18px]" />
              </Button>
            </div>
          )}
        </div>
        <ul
          id={listId}
          ref={listRef}
          className={cn(
            "-mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-1 md:scroll-px-8 lg:scroll-px-0 [scrollbar-width:none] md:-mx-8 md:px-8 lg:mx-0 lg:gap-4 lg:px-0 [&::-webkit-scrollbar]:hidden",
            v.list,
          )}
          data-lenis-prevent-horizontal
        >
          {items.map((photo, index) => (
            <li key={`${photo.src}-${index}`} className={cn("relative shrink-0 snap-start", v.item)}>
              <button
                type="button"
                onClick={() => openPhoto(photo)}
                className="group relative block size-full cursor-pointer overflow-hidden rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:rounded-[18px]"
                aria-label={`Perbesar foto ${photo.caption} — ${altSuffix}`}
              >
                <Image
                  src={photo.src}
                  alt={`${photo.caption} — ${altSuffix}`}
                  fill
                  sizes={v.sizes}
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                  loading="lazy"
                />
                <span className="absolute inset-0 bg-linear-to-b from-[#04362F00] from-50% to-[#04362FCC] lg:from-55%" />
                <span className="absolute inset-x-3 bottom-3 text-left text-[13px] font-semibold text-white lg:inset-x-4 lg:bottom-4 lg:text-sm">
                  <span className="line-clamp-1">{photo.caption}</span>
                  {photo.credit && <span className="mt-0.5 line-clamp-1 text-[10px] font-normal text-white/70">{photo.credit}</span>}
                </span>
                <span className="absolute top-3 right-3 rounded-full bg-white/90 p-1.5 text-primary opacity-0 shadow-md transition-opacity group-hover:opacity-100">
                  <ZoomIn aria-hidden="true" className="size-4" />
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      {detail === "drawer" ? (
        <Drawer open={open} onOpenChange={setOpen} showSwipeHandle swipeDirection={isLaptop ? "right" : "down"}>
          <DrawerContent className="data-[swipe-axis=x]:sm:[--drawer-content-width:28rem]">
            {selectedPhoto && (
              <div className="mx-auto flex min-h-0 w-full max-w-2xl flex-1 flex-col overflow-y-auto overscroll-contain">
                <DrawerHeader className="text-left md:text-left group-data-[swipe-axis=y]/drawer-popup:text-left">
                  <DrawerTitle className="font-heading text-lg font-semibold text-primary md:text-xl">
                    {selectedPhoto.caption}
                  </DrawerTitle>
                  <DrawerDescription className="text-sm text-pretty text-ink-muted">
                    {selectedPhoto.description ?? dialogDescription}
                  </DrawerDescription>
                </DrawerHeader>
                <div className="relative mx-4 mt-3 aspect-[4/3] shrink-0 overflow-hidden rounded-xl border border-line bg-muted/40">
                  <Image
                    src={selectedPhoto.src}
                    alt={`${selectedPhoto.caption} — ${altSuffix}`}
                    fill
                    sizes="(max-width: 704px) 92vw, 640px"
                    className="object-cover"
                  />
                </div>
                {selectedPhoto.highlights && selectedPhoto.highlights.length > 0 && (
                  <section aria-label={`Ada apa di ${selectedPhoto.caption}`} className="mx-4 mt-4 flex flex-col gap-2">
                    <h4 className="text-sm font-semibold text-primary">Ada apa di sini</h4>
                    <ul className="flex flex-wrap gap-2">
                      {selectedPhoto.highlights.map((item) => (
                        <li key={item} className="rounded-full bg-muted px-3 py-1 text-[13px] text-foreground">
                          {item}
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
                {showJamRamai && (
                  <section aria-label={`Jam ramai ${selectedPhoto.caption}`} className="mx-4 mt-4 flex flex-col gap-2">
                    <h4 className="text-sm font-semibold text-primary">Jam ramai</h4>
                    <JamRamaiChart tempat={selectedPhoto.caption} />
                  </section>
                )}
                <DrawerFooter className="pt-4">
                  {selectedPhoto.mapsQuery && (
                    <a
                      href={googleMapsSearchUrl(selectedPhoto.mapsQuery)}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Buka lokasi ${selectedPhoto.caption} di Google Maps (tab baru)`}
                      className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-[#ffffff2e] bg-[linear-gradient(180deg,#0b6355_0%,#04362f_100%)] px-5 text-sm font-semibold text-white no-underline shadow-[0_8px_18px_#09504633,inset_0_1px_0_#ffffff33] transition-[filter,transform] duration-200 hover:brightness-[1.06] active:scale-[0.98] focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-primary motion-reduce:transition-none"
                    >
                      <MapPin aria-hidden="true" className="size-[18px] text-brand-gold" />
                      Lihat Lokasi di Google Maps
                    </a>
                  )}
                  <DrawerClose render={<Button variant="outline" className="min-h-11 w-full rounded-full" />}>Tutup</DrawerClose>
                  {selectedPhoto.credit && <p className="text-xs text-ink-muted">{selectedPhoto.credit}</p>}
                </DrawerFooter>
              </div>
            )}
          </DrawerContent>
        </Drawer>
      ) : (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className={cn("p-4 sm:p-6 overflow-hidden rounded-2xl border border-line bg-card text-foreground", v.dialog)}>
            <DialogHeader className="mb-2">
              <DialogTitle className="text-lg md:text-xl font-heading font-semibold text-primary">
                {selectedPhoto?.caption}
              </DialogTitle>
              <DialogDescription className="text-sm text-ink-muted">
                {selectedPhoto?.description ?? dialogDescription}
              </DialogDescription>
            </DialogHeader>

            {selectedPhoto && (
              <div className={cn("relative w-full rounded-xl overflow-hidden bg-muted/40 border border-line", v.aspect)}>
                <Image
                  src={selectedPhoto.src}
                  alt={`${selectedPhoto.caption} — ${altSuffix}`}
                  fill
                  sizes={v.dialogSizes}
                  className={v.dialogImage}
                  priority
                />
              </div>
            )}
            {selectedPhoto?.credit && (
              <p className="mt-2 text-xs text-ink-muted">{selectedPhoto.credit}</p>
            )}
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
