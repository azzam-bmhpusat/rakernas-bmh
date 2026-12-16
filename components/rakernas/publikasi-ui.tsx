import Image from "next/image";
import Link from "next/link";
import { ChevronRight, Info, Search, X, type LucideIcon } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { ShareButton } from "@/components/rakernas/share-button";

export type HeroStat = { icon: LucideIcon; value: number; label: string };

/** Header halaman Publikasi: foto latar gelap, breadcrumb, badge emas, judul, deskripsi, statistik. */
export function PublikasiHero({
  title,
  badge,
  description,
  image,
  stats,
  share,
  homeHref = "/",
}: {
  title: string;
  badge: { icon: LucideIcon; label: string };
  description: string;
  image: string;
  stats?: HeroStat[];
  /** Tampilkan tombol Bagikan untuk path ini. */
  share?: { path: string };
  homeHref?: string;
}) {
  const BadgeIcon = badge.icon;
  return (
    <header className="relative isolate overflow-hidden rounded-3xl bg-brand-green-deep text-white shadow-lg">
      <Image src={image} alt="" fill priority sizes="(min-width: 1280px) 1280px, 100vw" className="-z-10 object-cover" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-brand-green-night/95 via-brand-green-deep/85 to-brand-green-night/60" />
      <div className="flex flex-col p-6 sm:p-8 md:p-12">
        <div className="flex items-center justify-between gap-3">
          <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-xs text-white/70 sm:text-sm">
            <Link href={homeHref} className="shrink-0 hover:text-white hover:underline">Beranda</Link>
            <ChevronRight className="size-3.5 shrink-0" aria-hidden />
            <span aria-current="page" className="truncate font-medium text-brand-gold-soft">{title}</span>
          </nav>
          {share && <ShareButton title={title} path={share.path} variant="dark" />}
        </div>
        <span className="mt-5 inline-flex w-fit items-center gap-1.5 rounded-full bg-brand-gold-soft/15 px-3 py-1.5 text-xs font-semibold tracking-wider text-brand-gold-soft ring-1 ring-brand-gold-soft/50">
          <BadgeIcon className="size-3.5" aria-hidden />
          {badge.label.toUpperCase()}
        </span>
        <h1 className="mt-4 font-heading text-3xl font-bold tracking-tight sm:text-4xl md:text-[52px] md:leading-[1.1]">{title}</h1>
        <p className="mt-3 max-w-2xl text-sm text-white/80 md:text-lg">{description}</p>
        {stats && stats.length > 0 && (
          <dl className="mt-7 flex gap-x-3 sm:flex-wrap sm:gap-x-7 sm:gap-y-4">
            {stats.map(({ icon: Icon, value, label }) => (
              <div key={label} className="flex min-w-0 items-center gap-2 sm:gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-brand-gold-soft ring-1 ring-white/15 backdrop-blur-sm sm:size-11 sm:rounded-2xl">
                  <Icon className="size-4 sm:size-5" aria-hidden />
                </span>
                <div className="flex flex-col-reverse">
                  <dt className="mt-1 text-xs text-white/70">{label}</dt>
                  <dd className="text-xl leading-none font-bold tabular-nums sm:text-2xl">{value}</dd>
                </div>
              </div>
            ))}
          </dl>
        )}
      </div>
    </header>
  );
}

/** Judul grup per hari: bulatan nomor, label, tanggal + jumlah, garis, aksi opsional. */
export function HariHeader({ nomor, sub, action }: { nomor: number; sub: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 sm:gap-4">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-green-deep text-base font-bold text-white">
        {nomor}
      </span>
      <div className="min-w-0">
        <h2 className="font-heading text-lg leading-tight font-bold text-ink dark:text-foreground">Hari {nomor}</h2>
        <p className="truncate text-xs text-ink-muted sm:text-sm">{sub}</p>
      </div>
      <span aria-hidden className="h-px flex-1 bg-line" />
      {action}
    </div>
  );
}

export function CatatanPublikasi({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-3 rounded-2xl border border-brand-gold-soft/60 bg-gold-50 p-4 text-sm text-brand-gold-text dark:bg-brand-gold-soft/10 dark:text-brand-gold-soft">
      <Info className="mt-0.5 size-5 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

export function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <Button
      type="button"
      variant="chip"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "h-11 shrink-0 gap-1.5 rounded-full px-4 text-sm font-medium sm:h-10",
        active
          ? "border-brand-green-deep bg-brand-green-deep text-white shadow-sm hover:bg-brand-green-deep/95"
          : "border-line bg-white text-ink hover:border-brand-green-deep/40 dark:bg-card dark:text-foreground",
      )}
    >
      {children}
    </Button>
  );
}

/** Kelompokkan item per tanggal (urut naik) → Hari 1..n. Urutan item dalam grup dipertahankan. */
export function groupByHari<T extends { tanggalIso: string }>(items: T[]) {
  const dates = [...new Set(items.map((i) => i.tanggalIso))].sort();
  return dates.map((iso, idx) => ({ nomor: idx + 1, iso, items: items.filter((i) => i.tanggalIso === iso) }));
}

/** '2026-12-04' -> 'Jumat, 4 Des 2026' */
export function tanggalPendek(iso: string, withDay = true): string {
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    ...(withDay ? { weekday: "long" } : {}), day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
  }).format(d).replace(/\./g, "");
}

export const searchInputClass =
  "h-11 sm:h-10 w-full rounded-full border border-line bg-white pr-4 pl-10 text-base md:text-sm outline-none placeholder:text-ink-muted focus-visible:border-brand-green-deep focus-visible:ring-2 focus-visible:ring-brand-green-deep/20 dark:bg-card";

/** Kolom pencarian standar publikasi memakai shadcn InputGroup + tombol hapus opsional. */
export function PublikasiSearchInput({
  value,
  onChange,
  placeholder,
  label,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label: string;
  className?: string;
}) {
  return (
    <InputGroup className={cn("h-11 w-full rounded-full border-line bg-white dark:bg-card sm:h-10", className)}>
      <InputGroupAddon className="pl-3.5 text-ink-muted">
        <Search className="size-4" aria-hidden="true" />
      </InputGroupAddon>
      <InputGroupInput
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className="h-full text-base text-ink placeholder:text-ink-muted md:text-sm"
      />
      {value && (
        <InputGroupAddon align="inline-end" className="pr-1.5">
          <InputGroupButton
            size="icon-xs"
            aria-label="Hapus pencarian"
            onClick={() => onChange("")}
            className="size-7 rounded-full text-ink-muted hover:text-primary"
          >
            <X className="size-3.5" aria-hidden="true" />
          </InputGroupButton>
        </InputGroupAddon>
      )}
    </InputGroup>
  );
}

export const linkBtn =
  "inline-flex items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50";

/** Link eksternal (tab baru) bila href diisi; tombol nonaktif bila belum ada. */
export function MaybeLink({ href, label, className, children }: {
  href: string | null; label: string; className?: string; children: React.ReactNode;
}) {
  if (!href) {
    return (
      <Button type="button" disabled variant="ghost" className={cn(linkBtn, "min-h-11 sm:min-h-10", className)} aria-label={`${label} (belum tersedia)`}>
        {children}
      </Button>
    );
  }
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cn(linkBtn, "min-h-11 sm:min-h-10", className)} aria-label={`${label} (tab baru)`}>
      {children}
    </a>
  );
}
