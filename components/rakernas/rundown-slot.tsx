import Link from "next/link";
import { connection } from "next/server";
import { CalendarClock, LockKeyhole, LogIn } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { RundownSection } from "@/components/rakernas/rundown-tabs";
import { checkMemberAccess } from "@/lib/auth/member-access";
import { getRundownDays } from "@/lib/content/server";
import { getEventSettings } from "@/lib/event-settings-server";
import { normalizeEventDisplayName } from "@/lib/event-title";

function RundownHeader({ eyebrow = "Jadwal Kegiatan" }: { eyebrow?: string }) {
  return (
    <div className="mx-auto flex max-w-3xl flex-col items-center gap-2 text-center md:gap-3">
      <p className="text-[11px] font-semibold tracking-[2px] text-brand-green-text uppercase md:text-xs md:tracking-[2.4px]">
        {eyebrow}
      </p>
      <h2 className="font-heading text-[28px] font-bold text-primary md:text-[40px]">Rundown Acara</h2>
    </div>
  );
}

/** Tampilan terkunci ketika pengunjung belum login; tidak ada data agenda yang dimuat atau dikirim. */
export function RundownLockedCard({
  nextPath = "/#rundown",
  eyebrow = "Jadwal Kegiatan",
}: {
  nextPath?: string;
  eyebrow?: string;
}) {
  return (
    <div className="site-container">
      <RundownHeader eyebrow={eyebrow} />
      <div className="mx-auto mt-7 max-w-[880px] md:mt-10">
        <div className="flex flex-col items-center gap-4 rounded-[20px] border border-line bg-surface/70 px-6 py-10 text-center md:gap-5 md:rounded-3xl md:px-12 md:py-14">
          <span
            aria-hidden="true"
            className="flex size-[76px] shrink-0 items-center justify-center rounded-full bg-brand-gold/15"
          >
            <span className="flex size-[54px] items-center justify-center rounded-full bg-linear-to-b from-brand-gold-soft to-brand-gold shadow-[0_8px_20px_color-mix(in_srgb,var(--brand-gold)_40%,transparent)]">
              <LockKeyhole aria-hidden="true" className="size-6 text-brand-green-night" />
            </span>
          </span>
          <div className="space-y-1.5">
            <h3 className="font-heading text-lg font-bold text-primary md:text-xl">
              Login untuk melihat Rundown Acara
            </h3>
            <p className="mx-auto max-w-md text-sm leading-relaxed text-ink-muted">
              Masuk dengan akun Anda untuk melihat jadwal lengkap rangkaian kegiatan.
            </p>
          </div>
          <Link
            href={`/login?next=${encodeURIComponent(nextPath)}`}
            className="group/login inline-flex min-h-[48px] items-center gap-3 rounded-full border border-white/35 bg-linear-to-b from-brand-green-deep to-brand-green-night py-1.5 pr-1.5 pl-6 text-[15px] font-semibold text-white shadow-[0_6px_16px_color-mix(in_srgb,var(--brand-green-deep)_25%,transparent)] transition-[filter] hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-gold"
          >
            <span>Masuk</span>
            <span
              aria-hidden="true"
              className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-gold text-brand-green-night transition-transform group-hover/login:translate-x-0.5"
            >
              <LogIn aria-hidden="true" className="size-4" />
            </span>
          </Link>
        </div>
      </div>
    </div>
  );
}

/** Tampilan ketika akun daerah sudah login tetapi daerahnya belum memiliki rundown atau sedang nonaktif. */
export function RundownEmptyCard({
  tenantName,
  message,
  eyebrow,
}: {
  tenantName: string;
  message?: string;
  eyebrow?: string;
}) {
  return (
    <div className="site-container">
      <RundownHeader eyebrow={eyebrow ?? `Jadwal Kegiatan · ${tenantName}`} />
      <div className="mx-auto mt-7 max-w-[880px] md:mt-10">
        <div className="flex flex-col items-center gap-3 rounded-[20px] border border-dashed border-line bg-surface/60 px-6 py-10 text-center md:rounded-3xl md:px-12 md:py-12">
          <span
            aria-hidden="true"
            className="flex size-12 items-center justify-center rounded-full bg-secondary text-primary"
          >
            <CalendarClock aria-hidden="true" className="size-5" />
          </span>
          <h3 className="font-heading text-base font-semibold text-primary md:text-lg">
            Rundown {tenantName}
          </h3>
          <p className="mx-auto max-w-md text-xs leading-relaxed text-ink-muted md:text-sm">
            {message ??
              `Rundown acara untuk ${tenantName} belum tersedia. Jadwal kegiatan akan segera diperbarui oleh panitia daerah.`}
          </p>
        </div>
      </div>
    </div>
  );
}

/** Fallback Suspense agar tidak terjadi layout shift maupun kilatan kartu terkunci saat sesi dicek. */
export function RundownSkeleton() {
  return (
    <div className="site-container" aria-busy="true" aria-label="Memuat rundown acara">
      <RundownHeader />
      <div className="mx-auto mt-7 max-w-[880px] md:mt-10">
        <Skeleton className="h-56 w-full rounded-[20px] md:rounded-3xl" />
      </div>
    </div>
  );
}

/**
 * Server component pembatas akses Rundown Acara:
 * - Belum login -> tampilkan RundownLockedCard tanpa memuat data jadwal.
 * - User daerah -> tampilkan rundown daerahnya masing-masing (tanpa fallback ke rundown pusat).
 * - User pusat -> tampilkan rundown pusat.
 */
export async function RundownSlot({
  startsAt,
  endDate,
  nextPath = "/#rundown",
}: {
  startsAt: string;
  endDate: string;
  nextPath?: string;
}) {
  await connection();
  const access = await checkMemberAccess();

  if (!access.user) {
    return <RundownLockedCard nextPath={nextPath} />;
  }

  if (access.tenant && !access.tenant.isPusat) {
    if (!access.tenant.isActive) {
      return (
        <RundownEmptyCard
          tenantName={access.tenant.nama}
          message={`Akses rundown untuk ${access.tenant.nama} sedang tidak aktif.`}
        />
      );
    }

    const [tenantSettings, rundownDays] = await Promise.all([
      getEventSettings(access.tenant.id),
      getRundownDays(access.tenant.id).catch(() => []),
    ]);

    if (rundownDays.length === 0) {
      return <RundownEmptyCard tenantName={access.tenant.nama} />;
    }

    const eventTitle = normalizeEventDisplayName(tenantSettings.eventName ?? `Rapat Kerja ${access.tenant.nama}`);
    return (
      <RundownSection
        startsAt={tenantSettings.startsAt}
        endDate={tenantSettings.endDate}
        days={rundownDays}
        eyebrow={`Jadwal Kegiatan · ${access.tenant.nama}`}
        subtitle={`Jadwal lengkap ${rundownDays.length} hari kegiatan ${eventTitle}`}
      />
    );
  }

  const rundownDays = await getRundownDays(access.tenantId).catch(() => []);
  return (
    <RundownSection
      startsAt={startsAt}
      endDate={endDate}
      days={rundownDays.length > 0 ? rundownDays : undefined}
    />
  );
}
