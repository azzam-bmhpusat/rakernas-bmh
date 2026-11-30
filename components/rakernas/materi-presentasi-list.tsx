"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import { Download, Eye, FileText, Presentation, Search, Sparkles } from "lucide-react";
import { cn } from "cn";
import type { MateriPresentasi } from "@/lib/content/schema";
import { inisial } from "@/lib/inisial";
import {
  CatatanPublikasi, Chip, HariHeader, MaybeLink, groupByHari, searchInputClass, tanggalPendek,
} from "@/components/rakernas/publikasi-ui";

type Format = "Semua" | "PDF" | "PPTX";

function FormatIcon({ format }: { format: MateriPresentasi["format"] }) {
  const pdf = format === "PDF";
  const Icon = pdf ? FileText : Presentation;
  return (
    <span className={cn(
      "flex size-11 shrink-0 flex-col items-center justify-center rounded-xl text-[9px] font-bold",
      pdf ? "bg-red-50 text-red-600 dark:bg-red-500/10" : "bg-amber-50 text-amber-600 dark:bg-amber-500/10",
    )}>
      <Icon className="size-4" aria-hidden />
      {format}
    </span>
  );
}

export function MateriPresentasiList({ materi }: { materi: MateriPresentasi[] }) {
  const [hari, setHari] = useState<number | null>(null);
  const [format, setFormat] = useState<Format>("Semua");
  const [q, setQ] = useState("");
  const allGroups = useMemo(() => groupByHari(materi), [materi]);
  const utama = materi[0];

  const needle = q.trim().toLowerCase();
  const groups = allGroups
    .filter((g) => hari === null || g.nomor === hari)
    .map((g) => ({
      ...g,
      items: g.items.filter((m) =>
        (format === "Semua" || m.format === format) &&
        (!needle || `${m.judul} ${m.pemateri} ${m.jabatan} ${m.sesi}`.toLowerCase().includes(needle))),
    }))
    .filter((g) => g.items.length > 0);
  const showUtama = hari === null && format === "Semua" && !needle;

  return (
    <div className="space-y-10 md:space-y-14">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div role="group" aria-label="Filter hari" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
          <Chip active={hari === null} onClick={() => setHari(null)}>Semua</Chip>
          {allGroups.map((g) => (
            <Chip key={g.nomor} active={hari === g.nomor} onClick={() => setHari(g.nomor)}>Hari {g.nomor}</Chip>
          ))}
        </div>
        <div className="flex flex-col gap-3 sm:flex-row lg:w-[480px]">
          <label className="relative flex-1">
            <span className="sr-only">Cari judul atau pemateri</span>
            <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-ink-muted" aria-hidden />
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari judul atau pemateri…" className={searchInputClass} />
          </label>
          <label className="sm:w-44">
            <span className="sr-only">Filter format</span>
            <select value={format} onChange={(e) => setFormat(e.target.value as Format)} className={cn(searchInputClass, "pl-4")}>
              <option value="Semua">Semua format</option>
              <option value="PDF">PDF</option>
              <option value="PPTX">PPTX</option>
            </select>
          </label>
        </div>
      </div>

      {showUtama && (
        <section aria-label="Materi utama" className="grid overflow-hidden rounded-[28px] bg-brand-green-deep text-white shadow-lg lg:grid-cols-[620px_1fr]">
          <div className="relative m-1.5 aspect-video overflow-hidden rounded-[22px]">
            <Image src="/galeri-fasilitas-hotel/ruang-acara.jpg" alt="" fill sizes="(min-width: 1024px) 620px, 100vw" className="object-cover" />
            <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-1 text-xs text-white backdrop-blur">
              <Presentation className="size-3.5" aria-hidden /> {utama.format}{utama.ukuran && ` · ${utama.ukuran}`}
            </span>
          </div>
          <div className="flex flex-col justify-center gap-4 p-6 md:p-10">
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-brand-gold-soft/15 px-3 py-1.5 text-[11px] font-semibold tracking-wider text-brand-gold-soft ring-1 ring-brand-gold-soft/50">
              <Sparkles className="size-3.5" aria-hidden />
              MATERI UTAMA · {utama.sesi.toUpperCase()}
            </span>
            <h2 className="font-heading text-2xl font-bold md:text-[32px] md:leading-tight">{utama.judul}</h2>
            <div className="flex items-center gap-3">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-gold-soft text-sm font-bold text-brand-green-deep">
                {inisial(utama.pemateri)}
              </span>
              <span className="text-sm">
                <span className="block font-semibold">{utama.pemateri}</span>
                <span className="block text-white/70">
                  {[utama.jabatan, tanggalPendek(utama.tanggalIso)].filter(Boolean).join(" · ")}{utama.waktu && `, ${utama.waktu}`}
                </span>
              </span>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <MaybeLink href={utama.driveUrl} label={`Unduh ${utama.judul}`} className="bg-brand-gold-soft text-brand-green-deep hover:bg-brand-gold-soft/90">
                <Download className="size-4" aria-hidden /> Unduh {utama.format}{utama.ukuran && ` · ${utama.ukuran}`}
              </MaybeLink>
              <MaybeLink href={utama.driveUrl} label={`Pratinjau ${utama.judul}`} className="bg-white/10 text-white ring-1 ring-white/25 hover:bg-white/15">
                <Eye className="size-4" aria-hidden /> Pratinjau
              </MaybeLink>
            </div>
          </div>
        </section>
      )}

      {groups.length === 0 && <p className="text-sm text-ink-muted">Tidak ada materi yang cocok.</p>}

      {groups.map((g) => (
        <section key={g.iso} aria-label={`Hari ${g.nomor}`} className="space-y-5">
          <HariHeader nomor={g.nomor} sub={`${tanggalPendek(g.iso)} · ${g.items.length} materi`} />
          <ul className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-white shadow-sm dark:bg-card">
            {g.items.map((m) => (
              <li key={m.judul} className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4 sm:flex-nowrap sm:px-6">
                <span className="w-12 shrink-0 text-center">
                  <span className="block text-sm font-bold text-ink tabular-nums dark:text-foreground">{m.waktu || "—"}</span>
                  <span className="block text-[10px] text-ink-muted">WIB</span>
                </span>
                <FormatIcon format={m.format} />
                <div className="min-w-0 flex-1 basis-40">
                  <h3 className="font-semibold text-ink dark:text-foreground">{m.judul}</h3>
                  <p className="text-sm text-ink-muted">{[m.pemateri, m.jabatan].filter(Boolean).join(" — ")}</p>
                </div>
                <span className="hidden text-sm text-ink-muted tabular-nums sm:block">{m.ukuran}</span>
                <MaybeLink href={m.driveUrl} label={`Unduh materi ${m.judul}`} className="w-full border border-brand-green-deep/30 text-brand-green-deep hover:bg-green-50 sm:w-auto dark:text-brand-gold-soft">
                  <Download className="size-4" aria-hidden /> Unduh<span className="sm:hidden">{m.ukuran && ` · ${m.ukuran}`}</span>
                </MaybeLink>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <CatatanPublikasi>
        Materi diunggah panitia setelah sesi berakhir. Materi bersifat internal — mohon tidak disebarluaskan tanpa izin.
      </CatatanPublikasi>
    </div>
  );
}
