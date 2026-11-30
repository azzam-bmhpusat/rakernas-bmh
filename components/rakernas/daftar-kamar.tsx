"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { BedDouble, Building2, Search, User, X } from "lucide-react";
import { cn } from "cn";
import { UserAvatar } from "@/components/auth/user-avatar";
import type { Kamar } from "@/lib/content/schema";
import { inisial } from "@/lib/inisial";


const chip =
  "inline-flex h-8 items-center rounded-full border px-3.5 text-sm font-medium transition focus-visible:ring-2 focus-visible:ring-brand-green focus-visible:outline-none";

/** Daftar kamar: pencarian, filter lantai, dikelompokkan per lantai, kartu bergaya kaca. */
export function DaftarKamar({ kamar, myId }: { kamar: Kamar[]; myId?: string | null }) {
  const [query, setQuery] = useState("");
  const [lantai, setLantai] = useState<number | null>(null);
  const q = useDeferredValue(query).trim().toLowerCase();

  const daftarLantai = useMemo(
    () => [...new Set(kamar.map((k) => k.lantai))].sort((a, b) => a - b),
    [kamar],
  );
  const kamarSaya = myId ? kamar.find((k) => k.penghuni.some((p) => p.id === myId)) : undefined;

  const hasil = kamar.filter(
    (k) =>
      (lantai === null || k.lantai === lantai) &&
      (!q ||
        k.nomor.toLowerCase().includes(q) ||
        k.penghuni.some((p) => p.nama.toLowerCase().includes(q))),
  );
  const grup = daftarLantai
    .map((l) => ({ lantai: l, kamar: hasil.filter((k) => k.lantai === l) }))
    .filter((g) => g.kamar.length > 0);
  const tampil = hasil.length;
  const ringkasan = (
    <p className="text-sm text-ink-muted">
      Menampilkan {tampil} dari {kamar.length} kamar
    </p>
  );

  const pilihLantai = (l: number | null) => setLantai(l);
  const keKamarSaya = () => {
    if (!kamarSaya) return;
    setQuery("");
    setLantai(kamarSaya.lantai);
    requestAnimationFrame(() =>
      document.getElementById(`kamar-${kamarSaya.nomor}`)?.scrollIntoView({ behavior: "smooth", block: "center" }),
    );
  };

  return (
    <div className="space-y-10">
      <div className="rounded-3xl border border-white/80 bg-white/70 p-4 shadow-[0_12px_32px_rgba(7,59,51,0.08)] backdrop-blur-xl md:p-7 dark:border-white/10 dark:bg-card/60">
        <div className="flex flex-col gap-3 sm:flex-row">
          <label className="flex h-14 shrink-0 items-center sm:flex-1 gap-3 rounded-2xl border border-line bg-surface px-4 focus-within:ring-2 focus-within:ring-brand-green dark:bg-background/40">
            <Search className="size-5 shrink-0 text-ink-muted" aria-hidden />
            <input
              type="text"
              inputMode="search"
              enterKeyHint="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama atau nomor kamar…"
              aria-label="Cari nama peserta atau nomor kamar"
              className="h-full min-w-0 flex-1 text-ellipsis bg-transparent text-base outline-none placeholder:text-ink-muted"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Hapus pencarian"
                className="flex size-8 items-center justify-center rounded-full text-ink-muted hover:bg-line/60"
              >
                <X className="size-4" />
              </button>
            )}
          </label>
          {kamarSaya && (
            <button
              type="button"
              onClick={keKamarSaya}
              className="inline-flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-brand-green-deep px-6 sm:w-auto font-semibold text-white transition hover:bg-brand-green-night focus-visible:ring-2 focus-visible:ring-brand-gold focus-visible:outline-none"
            >
              <BedDouble className="size-5 text-brand-gold-soft" aria-hidden />
              Kamar Saya
            </button>
          )}
        </div>

        <div className="-mx-4 mt-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden" role="group" aria-label="Filter lantai">
          <span className="mr-1 shrink-0 text-sm text-ink-muted">Lantai</span>
          {[null, ...daftarLantai].map((l) => {
            const aktif = lantai === l;
            return (
              <button
                key={l ?? "semua"}
                type="button"
                aria-pressed={aktif}
                onClick={() => pilihLantai(l)}
                className={cn(
                  chip,
                  "shrink-0",
                  aktif
                    ? "border-brand-green-deep bg-brand-green-deep text-white"
                    : "border-line bg-white/80 text-ink hover:border-brand-green dark:bg-transparent dark:text-foreground",
                )}
              >
                {l === null ? "Semua" : `Lantai ${l}`}
              </button>
            );
          })}
        </div>
      </div>

      {grup.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-line bg-white/50 px-6 py-14 text-center backdrop-blur-xl dark:bg-card/40">
          <Search className="mx-auto size-8 text-muted-foreground" aria-hidden />
          <p className="mt-3 font-medium">Peserta tidak ditemukan</p>
          <p className="text-sm text-muted-foreground">
            Tidak ada kamar atau peserta yang cocok dengan &ldquo;{query.trim()}&rdquo;.
          </p>
        </div>
      ) : (
        <div className="relative isolate">
          <span aria-hidden className="pointer-events-none absolute -top-10 -left-16 -z-10 size-64 rounded-full bg-brand-green/35 blur-[90px] md:size-[420px]" />
          <span aria-hidden className="pointer-events-none absolute top-1/3 -right-10 -z-10 size-72 rounded-full bg-brand-gold-soft/50 blur-[90px] md:size-[460px]" />
          <span aria-hidden className="pointer-events-none absolute bottom-0 left-1/4 -z-10 size-64 rounded-full bg-[#B5BE8A]/40 blur-[90px] md:size-[380px]" />

          <p className="sr-only" aria-live="polite">
            Menampilkan {tampil} dari {kamar.length} kamar
          </p>

          {lantai === null ? (
            <div className="space-y-5">
              {ringkasan}
              <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {hasil.map((k) => (
                  <KartuKamar key={k.nomor} kamar={k} q={q} milikSaya={k === kamarSaya} />
                ))}
              </ul>
            </div>
          ) : (
            <div className="space-y-12">
              {grup.map((g) => (
                <section key={g.lantai} aria-labelledby={`lantai-${g.lantai}`} className="space-y-5">
                  <div className="flex flex-wrap items-end justify-between gap-2">
                    <div>
                      <h2 id={`lantai-${g.lantai}`} className="font-heading text-2xl font-semibold text-ink md:text-[28px] dark:text-foreground">
                        Lantai {g.lantai}
                      </h2>
                      <p className="mt-1 text-sm text-ink-muted">
                        {g.kamar.length} kamar · {g.kamar.reduce((n, k) => n + k.penghuni.length, 0)} peserta
                      </p>
                    </div>
                    {ringkasan}
                  </div>
                  <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {g.kamar.map((k) => (
                      <KartuKamar key={k.nomor} kamar={k} q={q} milikSaya={k === kamarSaya} />
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function KartuKamar({ kamar: k, q, milikSaya }: { kamar: Kamar; q: string; milikSaya: boolean }) {
  const badge =
    "inline-flex h-[26px] items-center gap-1.5 rounded-full border border-white/80 bg-white/55 px-2.5 text-xs font-semibold text-brand-green-deep dark:border-white/10 dark:bg-white/5 dark:text-brand-gold-soft";
  return (
    <li
      id={`kamar-${k.nomor}`}
      className={cn(
        "flex scroll-mt-32 flex-col overflow-hidden rounded-[20px] border backdrop-blur-xl transition hover:-translate-y-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),inset_0_-2px_0_rgba(7,59,51,0.12),inset_1px_0_0_rgba(255,255,255,0.5),inset_-1px_0_0_rgba(7,59,51,0.08),0_12px_32px_rgba(7,59,51,0.10)] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.9),inset_0_-2px_0_rgba(7,59,51,0.12),inset_1px_0_0_rgba(255,255,255,0.5),inset_-1px_0_0_rgba(7,59,51,0.08),0_18px_40px_rgba(7,59,51,0.14)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12),inset_0_-2px_0_rgba(0,0,0,0.35),0_12px_32px_rgba(0,0,0,0.3)]",
        milikSaya
          ? "border-[1.5px] border-brand-gold-soft bg-[#FFF8E8]/70 dark:bg-brand-gold/10"
          : "border-white/80 bg-white/60 dark:border-white/10 dark:bg-card/50",
      )}
    >
      <div
        className={cn(
          "flex items-center gap-3 border-b border-white/15 bg-brand-green-deep/95 bg-[linear-gradient(135deg,rgba(255,255,255,0.14),transparent_60%)] px-5 pt-[18px] pb-4 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.25),inset_0_-2px_0_rgba(0,0,0,0.25),0_6px_16px_rgba(7,59,51,0.25)]",
          milikSaya && "ring-1 ring-inset ring-brand-gold-soft/60",
        )}
      >
        <div className="flex-1">
          <p className="text-xs font-semibold tracking-wide text-white/70">Kamar</p>
          <p className="text-[34px] leading-tight font-extrabold tracking-tight text-white tabular-nums">
            {k.nomor}
          </p>
        </div>
        <span
          className={cn(
            "flex size-12 items-center justify-center rounded-[14px] border border-white/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.3),inset_0_-2px_0_rgba(0,0,0,0.2)]",
            milikSaya ? "bg-[#E8C47C]/90 text-white" : "bg-white/15 text-brand-gold-soft",
          )}
        >
          <BedDouble className="size-[22px]" aria-hidden />
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-3 px-5 pt-4 pb-5">
        <div className="flex flex-wrap gap-2">
          <span className={badge}>
            <User className="size-3.5" aria-hidden /> {k.penghuni.length} Peserta
          </span>
          <span className={badge}>
            <Building2 className="size-3.5" aria-hidden /> Lantai {k.lantai}
          </span>
        </div>

        <p className="text-[11px] font-semibold tracking-[0.1em] text-ink-muted uppercase">Penghuni</p>
        <ul className="space-y-2">
          {k.penghuni.map((p) => {
            const cocok = q !== "" && p.nama.toLowerCase().includes(q);
            return (
              <li
                key={p.id}
                className={cn(
                  "flex items-center gap-3 rounded-[14px] border px-3 py-2.5",
                  cocok
                    ? "border-brand-gold-soft bg-brand-gold-soft/30"
                    : "border-white/85 bg-white/45 dark:border-white/10 dark:bg-white/5",
                )}
              >
                <UserAvatar
                  src={p.avatarUrl}
                  name={p.nama}
                  initials={inisial(p.nama)}
                  className="size-[38px] rounded-xl border border-white bg-[#E3EFE5]/70 text-sm font-semibold text-brand-green-deep dark:border-white/10 dark:text-brand-gold-soft"
                />
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-semibold text-ink dark:text-foreground">{p.nama}</span>
                  {p.wilayah !== "-" && (
                    <span className="block truncate text-[13px] text-ink-muted">{p.wilayah}</span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </li>
  );
}
