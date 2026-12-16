import type { Metadata } from "next";
import { SiteFooter } from "@/components/rakernas/site-footer";
import { PhotoGallery } from "@/components/rakernas/location-section";
import { JAKARTA_EXPLORE_GALLERY } from "@/content/rakernas";
import { getEventSettings } from "@/lib/event-settings-server";

export const instant = false;

export const metadata: Metadata = {
  title: "Testing Jam Ramai",
  robots: { index: false, follow: false },
};

/**
 * Halaman uji fitur jam ramai (BestTime + cache Supabase) pada galeri Jelajah Sekitar Blok M.
 * Tidak ditautkan dari menu; section di beranda belum memakai fitur ini.
 */
export default async function TestingJamRamaiPage() {
  const settings = await getEventSettings();

  return (
    <>
      <main className="min-w-0 flex-1 bg-surface">
        <div className="site-container flex flex-col gap-6 pt-[calc(96px+env(safe-area-inset-top))] pb-12 lg:gap-8 lg:pt-[calc(130px+env(safe-area-inset-top))] lg:pb-[104px]">
          <header className="flex flex-col gap-2">
            <p className="text-[11px] font-semibold tracking-[2px] text-brand-green-text uppercase lg:text-xs">Halaman testing</p>
            <h1 className="font-heading text-[28px] font-bold text-primary lg:text-[40px]/[46px]">Jam Ramai — Jelajah Sekitar Blok M</h1>
            <p className="max-w-[620px] text-sm/[1.6] text-ink-muted lg:text-base">
              Buka salah satu tempat. Grafik jam ramai tampil di bawah bagian &ldquo;Ada apa di sini&rdquo;.
            </p>
          </header>

          <PhotoGallery
            title="Jelajah Sekitar Blok M"
            items={JAKARTA_EXPLORE_GALLERY}
            variant="landscape"
            detail="drawer"
            altSuffix="Blok M, Jakarta Selatan"
            dialogDescription="Jelajah sekitar Blok M, Jakarta Selatan"
            showJamRamai
          />
        </div>
      </main>
      <SiteFooter settings={settings} />
    </>
  );
}
