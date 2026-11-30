"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import { ArrowUpRight, CalendarDays, Images, MapPin, Search, Sparkles } from "lucide-react";
import type { AlbumKegiatan } from "@/lib/content/schema";
import {
  CatatanPublikasi, Chip, HariHeader, MaybeLink, groupByHari, searchInputClass, tanggalPendek,
} from "@/components/rakernas/publikasi-ui";

export function GaleriKegiatanList({ albums }: { albums: AlbumKegiatan[] }) {
  const [hari, setHari] = useState<number | null>(null);
  const [q, setQ] = useState("");
  const allGroups = useMemo(() => groupByHari(albums), [albums]);
  const featured = albums[0];
  const featuredHari = allGroups.find((g) => g.iso === featured.tanggalIso)?.nomor ?? 1;
  const others = albums.filter((a) => a !== featured).slice(0, 2);

  const needle = q.trim().toLowerCase();
  const groups = allGroups
    .filter((g) => hari === null || g.nomor === hari)
    .map((g) => ({
      ...g,
      items: g.items.filter((a) => !needle || `${a.judul} ${a.lokasi} ${a.deskripsi}`.toLowerCase().includes(needle)),
    }))
    .filter((g) => g.items.length > 0);

  return (
    <div className="space-y-10 md:space-y-14">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div role="group" aria-label="Filter hari" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
          <Chip active={hari === null} onClick={() => setHari(null)}>Semua</Chip>
          {allGroups.map((g) => (
            <Chip key={g.nomor} active={hari === g.nomor} onClick={() => setHari(g.nomor)}>Hari {g.nomor}</Chip>
          ))}
        </div>
        <label className="relative w-full md:w-80">
          <span className="sr-only">Cari album kegiatan</span>
          <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-ink-muted" aria-hidden />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari album kegiatan…" className={searchInputClass} />
        </label>
      </div>

      {hari === null && !needle && (
        <section aria-label="Album unggulan" className="grid overflow-hidden rounded-[28px] bg-brand-green-deep text-white shadow-lg lg:grid-cols-[1fr_440px]">
          <div className="p-1.5 sm:grid sm:aspect-[16/9] sm:grid-cols-3 sm:grid-rows-2 sm:gap-1.5 lg:aspect-auto lg:min-h-[400px]">
            <div className="relative aspect-[4/3] overflow-hidden rounded-[22px] sm:col-span-2 sm:row-span-2 sm:aspect-auto">
              <Image src={featured.cover} alt={featured.judul} fill priority sizes="(min-width: 1024px) 520px, 100vw" className="object-cover" />
            </div>
            {others.map((a, i) => (
              <div key={a.judul} className="relative hidden overflow-hidden rounded-[22px] sm:block">
                <Image src={a.cover} alt="" fill sizes="240px" className="object-cover" />
                {i === others.length - 1 && (
                  <span className="absolute inset-0 flex flex-col items-center justify-center bg-brand-green-night/60 text-center">
                    <span className="text-2xl font-bold">+{Math.max(featured.jumlahFoto - 3, 0)}</span>
                    <span className="text-xs text-white/80">foto lainnya</span>
                  </span>
                )}
              </div>
            ))}
          </div>
          <div className="flex flex-col justify-center gap-4 p-6 md:p-10">
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-brand-gold-soft/15 px-3 py-1.5 text-[11px] font-semibold tracking-wider text-brand-gold-soft ring-1 ring-brand-gold-soft/50">
              <Sparkles className="size-3.5" aria-hidden />
              ALBUM UNGGULAN · HARI {featuredHari}
            </span>
            <h2 className="font-heading text-2xl font-bold md:text-[32px] md:leading-tight">{featured.judul}</h2>
            {featured.deskripsi && <p className="text-sm text-white/80 md:text-base">{featured.deskripsi}</p>}
            <ul className="space-y-2 text-sm text-white/85">
              <li className="flex items-center gap-2"><CalendarDays className="size-4 text-brand-gold-soft" aria-hidden />{tanggalPendek(featured.tanggalIso)}</li>
              <li className="flex items-center gap-2"><MapPin className="size-4 text-brand-gold-soft" aria-hidden />{featured.lokasi}</li>
              <li className="flex items-center gap-2"><Images className="size-4 text-brand-gold-soft" aria-hidden />{featured.jumlahFoto} foto</li>
            </ul>
            <MaybeLink href={featured.driveUrl} label={`Lihat semua foto ${featured.judul}`} className="mt-2 w-full bg-brand-gold-soft text-brand-green-deep hover:bg-brand-gold-soft/90 sm:w-fit">
              Lihat semua foto <ArrowUpRight className="size-4" aria-hidden />
            </MaybeLink>
          </div>
        </section>
      )}

      {groups.length === 0 && <p className="text-sm text-ink-muted">Tidak ada album yang cocok.</p>}

      {groups.map((g) => (
        <section key={g.iso} aria-label={`Hari ${g.nomor}`} className="space-y-5">
          <HariHeader nomor={g.nomor} sub={`${tanggalPendek(g.iso)} · ${g.items.length} album`} />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
            {g.items.map((a) => (
              <article key={a.judul} className="group flex flex-col overflow-hidden rounded-3xl border border-line bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:bg-card">
                <div className="relative aspect-[4/3] overflow-hidden">
                  <Image src={a.cover} alt={a.judul} fill sizes="(min-width: 1024px) 384px, (min-width: 640px) 50vw, 100vw" className="object-cover transition duration-500 group-hover:scale-105" />
                  <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 text-xs font-medium text-white backdrop-blur">
                    <Images className="size-3.5" aria-hidden />{a.jumlahFoto}
                  </span>
                </div>
                <div className="flex flex-1 flex-col gap-2 p-5">
                  <p className="text-[11px] font-semibold tracking-wider text-brand-gold-text">
                    HARI {g.nomor} <span className="text-ink-muted">· {tanggalPendek(a.tanggalIso, false)}</span>
                  </p>
                  <h3 className="font-heading text-lg font-bold text-ink dark:text-foreground">{a.judul}</h3>
                  {a.deskripsi && <p className="text-sm text-ink-muted">{a.deskripsi}</p>}
                  <div className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-4">
                    <span className="flex min-w-0 items-center gap-1.5 text-xs text-ink-muted">
                      <MapPin className="size-3.5 shrink-0" aria-hidden /><span className="truncate">{a.lokasi}</span>
                    </span>
                    <MaybeLink href={a.driveUrl} label={`Lihat foto ${a.judul}`} className="px-0 py-0 text-brand-green-deep hover:underline dark:text-brand-gold-soft">
                      Lihat foto <ArrowUpRight className="size-4" aria-hidden />
                    </MaybeLink>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      ))}

      <CatatanPublikasi>
        Foto beresolusi penuh tersimpan di Google Drive. Album baru ditambahkan panitia setelah setiap sesi selesai.
      </CatatanPublikasi>
    </div>
  );
}
