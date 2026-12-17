import Link from "next/link";
import {
  ArrowRight, ArrowUpRight, BadgeCheck, BedDouble, BookOpen, Building2, CalendarCheck, FileSpreadsheet,
  Images, ListOrdered, MapPinned, Monitor, MonitorPlay, NotebookPen, QrCode, Radio, ScanLine,
  Settings, Shirt, TriangleAlert, Users, BarChart3, UserCheck, type LucideIcon,
} from "lucide-react";
import { cn } from "cn";
import { BentoBarChart } from "@/components/admin/bento-bar-chart";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { BentoItem, BentoKey, BentoSize } from "@/lib/dashboard-menu";
import type { BentoLoader, BentoStat } from "@/lib/dashboard-stats";

const ICONS: Record<BentoKey, LucideIcon> = {
  rekap: FileSpreadsheet, monitoring: BarChart3, sesi: CalendarCheck, users: Users, scan: ScanLine,
  galeri: Images, materi: BookOpen, notula: NotebookPen, hotel: BedDouble, rundown: ListOrdered,
  dresscode: Shirt, fasilitas: MapPinned, daerah: Building2, qr: QrCode, qrLive: Radio,
  videotron: Monitor, videotronAula: MonitorPlay, verifikasi: BadgeCheck, absen: UserCheck,
  pengaturan: Settings,
};

/** Grid 1 / 2 / 4 kolom mengikuti lebar area konten (container query pada induk `@container`). */
export const BENTO_GRID =
  "grid auto-rows-[minmax(9rem,auto)] grid-cols-1 gap-3 @md:grid-cols-2 @min-[56rem]:grid-cols-4 @min-[56rem]:gap-4";

const SPAN: Record<BentoSize, string> = {
  small: "",
  wide: "@md:col-span-2",
  large: "@md:col-span-2 @min-[56rem]:row-span-2",
};

const CARD = "relative h-full min-w-0 gap-3 rounded-2xl border border-line bg-white p-4 ring-0 shadow-2xs sm:p-5";

/** Kotak dengan latar "faded grid": garis 24px di pojok kanan atas yang memudar ke dalam. */
const GRID_KEYS: BentoKey[] = ["sesi", "users"];
const FADED_GRID =
  "pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(to_right,color-mix(in_srgb,var(--brand-green)_22%,transparent)_1px,transparent_1px),linear-gradient(to_bottom,color-mix(in_srgb,var(--brand-green)_22%,transparent)_1px,transparent_1px)] bg-size-[24px_24px] [mask-image:radial-gradient(ellipse_60%_100%_at_top_right,black,transparent_75%)]";

export function BentoCard({
  item,
  scope,
  stat,
  error,
}: {
  item: BentoItem;
  /** Label cakupan bila berbeda dari cakupan halaman. */
  scope?: string;
  stat?: BentoStat;
  error?: boolean;
}) {
  const Icon = ICONS[item.key];
  const Arrow = item.external ? ArrowUpRight : ArrowRight;
  const value = typeof stat?.value === "number" ? stat.value.toLocaleString("id-ID") : stat?.value;

  return (
    <Card
      className={cn(
        CARD,
        SPAN[item.size],
        "transition-[border-color,box-shadow] hover:shadow-md hover:border-ring focus-within:border-ring motion-reduce:transition-none",
        // Irisan warna di tepi kiri sebagai aksen.
        "before:absolute before:inset-y-5 before:left-0 before:w-1 before:rounded-r-full before:bg-brand-green",
        GRID_KEYS.includes(item.key) && "isolate",
      )}
    >
      {GRID_KEYS.includes(item.key) && <span aria-hidden="true" className={FADED_GRID} />}
      <div className="flex items-start gap-2.5">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-secondary text-primary">
          <Icon className="size-4" aria-hidden="true" />
        </span>
        <h2 className="min-w-0 flex-1 self-center font-heading text-sm leading-snug font-bold text-primary">
          {/* Tautan direntangkan menutupi seluruh kotak; grafik diangkat di atasnya. */}
          <Link
            href={item.href}
            target={item.external ? "_blank" : undefined}
            rel={item.external ? "noopener noreferrer" : undefined}
            className="outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-ring"
          >
            {item.label}
          </Link>
          {scope && <span className="block text-[11px] font-medium text-ink-muted">{scope}</span>}
        </h2>
        <Arrow className="size-4 shrink-0 self-center text-ink-muted" aria-hidden="true" />
      </div>

      {error ? (
        <p className="mt-auto flex items-start gap-2 text-xs text-danger">
          <TriangleAlert className="size-4 shrink-0" aria-hidden="true" />
          Gagal memuat data. Buka halamannya atau muat ulang.
        </p>
      ) : stat ? (
        <>
          <div className={stat.chart ? undefined : "mt-auto"}>
            <p className="font-heading text-3xl font-bold break-words text-primary tabular-nums">{value}</p>
            <p className="line-clamp-2 text-xs text-ink-muted">{stat.caption}</p>
          </div>

          {stat.chart &&
            (stat.chart.data.length > 0 ? (
              <div className="relative z-10 min-w-0">
                <BentoBarChart data={stat.chart.data} horizontal={stat.chart.horizontal} />
              </div>
            ) : (
              <p className="my-auto py-6 text-center text-xs text-ink-muted">{stat.chart.empty}</p>
            ))}

          {stat.recent && stat.recent.length > 0 && (
            <ul className="divide-y divide-line/60 border-t border-line">
              {stat.recent.map((r) => (
                <li key={r.id} className="flex flex-col py-2 text-xs @md:flex-row @md:items-baseline @md:justify-between @md:gap-3">
                  <span className="min-w-0 truncate font-semibold text-primary">{r.title}</span>
                  <span className="min-w-0 truncate text-[11px] text-ink-muted @md:text-right">{r.meta}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <p className="mt-auto text-xs text-ink-muted">{item.description}</p>
      )}
    </Card>
  );
}

/** Menjalankan loader satu kotak; kegagalan hanya memengaruhi kotak ini. */
export async function BentoTile({ item, scope, load }: { item: BentoItem; scope?: string; load: BentoLoader }) {
  let stat: BentoStat;
  try {
    stat = await load();
  } catch (error) {
    console.error(`Dashboard: gagal memuat ${item.key}:`, error);
    return <BentoCard item={item} scope={scope} error />;
  }
  return <BentoCard item={item} scope={scope} stat={stat} />;
}

export function BentoSkeleton({ size }: { size: BentoSize }) {
  return (
    <Card className={cn(CARD, SPAN[size])} aria-busy="true">
      <div className="flex items-center gap-2.5">
        <Skeleton className="size-9 rounded-[10px]" />
        <Skeleton className="h-4 w-28" />
      </div>
      {size === "large" && <Skeleton className="min-h-40 flex-1 rounded-xl" />}
      <div className="mt-auto space-y-2">
        <Skeleton className="h-8 w-16" />
        <Skeleton className="h-3 w-32" />
      </div>
    </Card>
  );
}
