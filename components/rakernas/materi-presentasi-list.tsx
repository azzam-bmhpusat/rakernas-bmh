"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import { Download, ExternalLink, Eye, FileText, Link2, Presentation, Sparkles } from "lucide-react";
import { cn } from "cn";
import { linkHostLabel, type MateriPresentasi } from "@/lib/content/schema";
import { inisial } from "@/lib/inisial";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  CatatanPublikasi, Chip, HariHeader, MaybeLink, PublikasiSearchInput, groupByHari, tanggalPendek,
} from "@/components/rakernas/publikasi-ui";

type FormatFilter = "Semua" | "PDF" | "PPT" | "LINK";

const FORMAT_OPTIONS: { value: FormatFilter; label: string }[] = [
  { value: "Semua", label: "Semua format" },
  { value: "PDF", label: "PDF" },
  { value: "PPT", label: "PPT / PPTX" },
  { value: "LINK", label: "Tautan / Link" },
];

function FormatIcon({ format }: { format: MateriPresentasi["format"] }) {
  const isPdf = format === "PDF";
  const isLink = format === "LINK";
  const Icon = isPdf ? FileText : isLink ? Link2 : Presentation;
  return (
    <span className={cn(
      "flex size-11 shrink-0 flex-col items-center justify-center rounded-xl text-[9px] font-bold",
      isPdf
        ? "bg-red-50 text-red-600 dark:bg-red-500/10"
        : isLink
          ? "bg-green-100 text-brand-green-deep dark:bg-brand-green/15 dark:text-brand-gold-soft"
          : "bg-amber-50 text-amber-600 dark:bg-amber-500/10",
    )}>
      <Icon className="size-4" aria-hidden />
      {format}
    </span>
  );
}

function materiMetaLabel(m: MateriPresentasi): string {
  if (m.sourceType === "upload") return m.ukuran;
  if (m.ukuran && m.ukuran !== "0 MB") return m.ukuran;
  return linkHostLabel(m.driveUrl);
}

export function MateriPresentasiList({ materi }: { materi: MateriPresentasi[] }) {
  const [hari, setHari] = useState<number | null>(null);
  const [format, setFormat] = useState<FormatFilter>("Semua");
  const [q, setQ] = useState("");
  const allGroups = useMemo(() => groupByHari(materi), [materi]);
  const utama = materi[0];
  const utamaMeta = materiMetaLabel(utama);

  const needle = q.trim().toLowerCase();
  const groups = allGroups
    .filter((g) => hari === null || g.nomor === hari)
    .map((g) => ({
      ...g,
      items: g.items.filter((m) =>
        (format === "Semua" ||
          (format === "PPT" ? m.format === "PPT" || m.format === "PPTX" : m.format === format)) &&
        (!needle || `${m.judul} ${m.pemateri} ${m.jabatan} ${m.sesi}`.toLowerCase().includes(needle))),
    }))
    .filter((g) => g.items.length > 0);
  const showUtama = hari === null && format === "Semua" && !needle;

  return (
    <div className="space-y-10 md:space-y-14">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div role="group" aria-label="Filter hari" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 no-scrollbar">
          <Chip active={hari === null} onClick={() => setHari(null)}>Semua</Chip>
          {allGroups.map((g) => (
            <Chip key={g.nomor} active={hari === g.nomor} onClick={() => setHari(g.nomor)}>Hari {g.nomor}</Chip>
          ))}
        </div>
        <div className="flex flex-col gap-3 sm:flex-row lg:w-[480px]">
          <PublikasiSearchInput
            value={q}
            onChange={setQ}
            placeholder="Cari judul atau pemateri…"
            label="Cari judul atau pemateri"
            className="sm:flex-1"
          />
          <Select items={FORMAT_OPTIONS} value={format} onValueChange={(v) => v && setFormat(v as FormatFilter)}>
            <SelectTrigger
              aria-label="Filter format"
              className="h-11 w-full rounded-full border-line bg-white px-4 text-sm text-ink dark:bg-card sm:h-10 sm:w-44"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="w-(--anchor-width) min-w-44">
              {FORMAT_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {showUtama && (
        <section aria-label="Materi utama" className="grid overflow-hidden rounded-[28px] bg-brand-green-deep text-white shadow-lg lg:grid-cols-[620px_1fr]">
          <div className="relative m-1.5 aspect-video overflow-hidden rounded-[22px]">
            <Image src="/materi/materi-utama.png" alt="" fill sizes="(min-width: 1024px) 620px, 100vw" className="object-cover" />
            <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-1 text-xs text-white backdrop-blur">
              {utama.format === "LINK" ? <Link2 className="size-3.5" aria-hidden /> : <Presentation className="size-3.5" aria-hidden />}
              {utama.format === "LINK" ? "Tautan" : utama.format}
              {utamaMeta && ` · ${utamaMeta}`}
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
              {utama.sourceType === "upload" ? (
                <>
                  <MaybeLink href={utama.downloadUrl} label={`Unduh ${utama.judul}`} className="bg-brand-gold-soft text-brand-green-deep hover:bg-brand-gold-soft/90">
                    <Download className="size-4" aria-hidden /> Unduh {utama.format}{utama.ukuran && ` · ${utama.ukuran}`}
                  </MaybeLink>
                  <MaybeLink href={utama.previewUrl} label={`Pratinjau ${utama.judul}`} className="bg-white/10 text-white ring-1 ring-white/25 hover:bg-white/15">
                    <Eye className="size-4" aria-hidden /> Pratinjau
                  </MaybeLink>
                </>
              ) : (
                <MaybeLink href={utama.driveUrl} label={`Buka tautan ${utama.judul}`} className="bg-brand-gold-soft text-brand-green-deep hover:bg-brand-gold-soft/90">
                  <ExternalLink className="size-4" aria-hidden /> Buka Tautan
                </MaybeLink>
              )}
            </div>
          </div>
        </section>
      )}

      {groups.length === 0 && <p className="text-sm text-ink-muted">Tidak ada materi yang cocok.</p>}

      {groups.map((g) => (
        <section key={g.iso} aria-label={`Hari ${g.nomor}`} className="space-y-5">
          <HariHeader nomor={g.nomor} sub={`${tanggalPendek(g.iso)} · ${g.items.length} materi`} />
          <ul className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-white shadow-sm dark:bg-card">
            {g.items.map((m) => {
              const meta = materiMetaLabel(m);
              return (
                <li key={m.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4 sm:flex-nowrap sm:px-6">
                  <span className="w-12 shrink-0 text-center">
                    <span className="block text-sm font-bold text-ink tabular-nums dark:text-foreground">{m.waktu || "—"}</span>
                    <span className="block text-[10px] text-ink-muted">WIB</span>
                  </span>
                  <FormatIcon format={m.format} />
                  <div className="min-w-0 flex-1 basis-40">
                    <h3 className="font-semibold text-ink dark:text-foreground">{m.judul}</h3>
                    <p className="text-sm text-ink-muted">{[m.pemateri, m.jabatan].filter(Boolean).join(" — ")}</p>
                  </div>
                  <span className="hidden text-sm text-ink-muted tabular-nums sm:block">{meta}</span>
                  {m.sourceType === "upload" ? (
                    <MaybeLink href={m.downloadUrl} label={`Unduh materi ${m.judul}`} className="w-full border border-brand-green-deep/30 text-brand-green-deep hover:bg-green-50 sm:w-auto dark:text-brand-gold-soft">
                      <Download className="size-4" aria-hidden /> Unduh<span className="sm:hidden">{meta && ` · ${meta}`}</span>
                    </MaybeLink>
                  ) : (
                    <MaybeLink href={m.driveUrl} label={`Buka tautan ${m.judul}`} className="w-full border border-brand-green-deep/30 text-brand-green-deep hover:bg-green-50 sm:w-auto dark:text-brand-gold-soft">
                      <ExternalLink className="size-4" aria-hidden /> Buka Link
                    </MaybeLink>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      <CatatanPublikasi>
        Materi diunggah panitia setelah sesi berakhir. Materi bersifat internal — mohon tidak disebarluaskan tanpa izin.
      </CatatanPublikasi>
    </div>
  );
}
