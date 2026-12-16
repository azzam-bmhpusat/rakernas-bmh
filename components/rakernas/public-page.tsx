import { Suspense } from "react";
import { SiteFooter } from "@/components/rakernas/site-footer";
import { getEventSettings } from "@/lib/event-settings-server";
import { tenantHomePath } from "@/lib/tenant";
import { getMyActiveTenant } from "@/lib/tenant-session";

/** Footer situs publik dengan data acara terkini (mengikuti tenant akun yang login atau Pusat). */
export async function PublicFooter({ showNav }: { showNav?: boolean } = {}) {
  const tenant = await getMyActiveTenant();
  const settings = await getEventSettings(tenant?.id);
  const isDaerah = tenant?.isPusat === false;
  return (
    <SiteFooter
      className="bg-brand-green-night"
      settings={settings}
      showNav={showNav}
      homePath={tenantHomePath(tenant?.slug)}
      isDaerah={isDaerah}
    />
  );
}

/**
 * Kerangka halaman publik sederhana: judul halaman + area isi + footer.
 * Navbar berasal dari app/(site)/layout.tsx.
 */
export async function PublicPage({
  title,
  hero,
  children,
}: {
  title: string;
  /** Header khusus pengganti judul polos; harus memuat <h1> sendiri. */
  hero?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <>
      <main className="bg-background flex-1 overflow-x-clip pt-[calc(72px+env(safe-area-inset-top)+1rem)] pb-10 md:pt-[calc(72px+env(safe-area-inset-top)+4rem)] md:pb-16">
        <div className="site-container">
          <Suspense fallback={null}>
            {hero ?? (
              <h1 className="font-heading text-2xl font-semibold tracking-tight text-primary md:text-4xl">
                {title}
              </h1>
            )}
          </Suspense>
          <div className="mt-8 min-h-[40vh]">{children}</div>
        </div>
      </main>
      <Suspense fallback={null}>
        <PublicFooter />
      </Suspense>
    </>
  );
}
