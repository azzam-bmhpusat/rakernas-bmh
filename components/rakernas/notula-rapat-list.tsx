"use client";

import { useId, useMemo, useState } from "react";
import { CheckCircle2, ChevronDown, Clock, FileText, MapPin, Mic, Search, Sparkles, User, Users } from "lucide-react";
import { cn } from "cn";
import type { KeputusanKunci, NotulaRapat } from "@/lib/content/schema";
import {
  CatatanPublikasi, Chip, HariHeader, MaybeLink, groupByHari, searchInputClass, tanggalPendek,
} from "@/components/rakernas/publikasi-ui";

type Status = "Semua" | NotulaRapat["status"];

function StatusBadge({ status }: { status: NotulaRapat["status"] }) {
  const final = status === "Final";
  return (
    <span className={cn(
      "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold",
      final ? "bg-green-100 text-brand-green-deep dark:bg-brand-green-deep/30 dark:text-white"
        : "bg-gold-50 text-brand-gold-text ring-1 ring-brand-gold-soft/60 dark:bg-brand-gold-soft/10 dark:text-brand-gold-soft",
    )}>
      {final ? <CheckCircle2 className="size-3.5" aria-hidden /> : <Clock className="size-3.5" aria-hidden />}
      {final ? "Final" : "Draf — menunggu pengesahan"}
    </span>
  );
}

/** Isi sesi: ringkas 4 baris, tombol di bawah untuk membuka seluruh isi. */
function SesiIsi({ isi }: { isi: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const long = isi.length > 320 || isi.split("\n").length > 4;
  return (
    <div className="mt-2">
      <p id={id} className={cn("text-sm whitespace-pre-line text-ink dark:text-foreground", long && !open && "line-clamp-4")}>
        {isi}
      </p>
      {long && (
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((v) => !v)}
          className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-brand-green/30 bg-white/70 px-3 py-2 text-sm font-semibold text-brand-green-deep transition-colors hover:bg-white dark:border-white/15 dark:bg-white/5 dark:text-brand-gold-soft dark:hover:bg-white/10"
        >
          {open ? "Tutup" : "Lihat selengkapnya"}
          <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden />
        </button>
      )}
    </div>
  );
}

export function NotulaRapatList({ notula, kunci }: { notula: NotulaRapat[]; kunci: KeputusanKunci[] }) {
  const [status, setStatus] = useState<Status>("Semua");
  const [q, setQ] = useState("");
  const allGroups = useMemo(() => groupByHari(notula), [notula]);
  const finalCount = notula.filter((n) => n.status === "Final").length;
  const counts: Record<Status, number> = { Semua: notula.length, Final: finalCount, Draf: notula.length - finalCount };

  const needle = q.trim().toLowerCase();
  const groups = allGroups
    .map((g) => ({
      ...g,
      items: g.items.filter((n) =>
        (status === "Semua" || n.status === status) &&
        (!needle || `${n.judul} ${n.notulis} ${n.tempat} ${n.sesi.map((s) => `${s.tema} ${s.pengisi} ${s.isi}`).join(" ")}`.toLowerCase().includes(needle))),
    }))
    .filter((g) => g.items.length > 0);

  return (
    <div className="space-y-10">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div role="group" aria-label="Filter status" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
          {(["Semua", "Final", "Draf"] as const).map((s) => (
            <Chip key={s} active={status === s} onClick={() => setStatus(s)}>
              {s}
              <span className={cn("rounded-full px-1.5 text-xs", status === s ? "bg-white/20" : "bg-line/60")}>{counts[s]}</span>
            </Chip>
          ))}
        </div>
        <label className="relative w-full md:w-80">
          <span className="sr-only">Cari rapat, notulis, tema</span>
          <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-ink-muted" aria-hidden />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari rapat, notulis, tema…" className={searchInputClass} />
        </label>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_360px] lg:items-start">
        <aside aria-label="Keputusan kunci" className="relative isolate overflow-hidden rounded-[28px] bg-brand-green-deep p-6 text-white shadow-lg lg:sticky lg:top-28 lg:order-last">
          <span aria-hidden className="absolute -top-20 -right-16 -z-10 size-56 rounded-full bg-brand-green/30 blur-3xl" />
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-gold-soft/15 px-3 py-1.5 text-[11px] font-semibold tracking-wider text-brand-gold-soft ring-1 ring-brand-gold-soft/50">
            <Sparkles className="size-3.5" aria-hidden /> KEPUTUSAN KUNCI
          </span>
          <h2 className="mt-4 font-heading text-xl font-bold">Hasil utama Rakernas BMH</h2>
          {kunci.length > 0 && (
            <ul className="mt-5 grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
              {kunci.map((k) => (
                <li key={k.label} className="flex items-center gap-3 rounded-2xl bg-white/10 p-3 ring-1 ring-white/10 sm:flex-col sm:items-start lg:flex-row lg:items-center">
                  <span className="min-w-14 font-heading text-2xl font-bold text-brand-gold-soft tabular-nums">{k.nilai}</span>
                  <span className="text-sm text-white/85">{k.label}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-5 border-t border-white/15 pt-5">
            <div className="flex justify-between text-sm">
              <span className="text-white/80">Notula disahkan</span>
              <span className="font-semibold tabular-nums">{finalCount} / {notula.length}</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/15" role="progressbar" aria-valuemin={0} aria-valuemax={notula.length} aria-valuenow={finalCount} aria-label="Notula disahkan">
              <div className="h-full rounded-full bg-brand-gold-soft" style={{ width: `${(finalCount / notula.length) * 100}%` }} />
            </div>
          </div>
        </aside>

        <div className="space-y-10">
          {groups.length === 0 && <p className="text-sm text-ink-muted">Tidak ada notula yang cocok.</p>}
          {groups.map((g) => (
            <section key={g.iso} aria-label={`Hari ${g.nomor}`} className="space-y-5">
              <HariHeader nomor={g.nomor} sub={`${tanggalPendek(g.iso)} · ${g.items.length} rapat`} />
              {g.items.map((n) => (
                <article key={n.judul} className="space-y-4 rounded-3xl border border-line bg-white p-5 shadow-sm md:p-6 dark:bg-card">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <StatusBadge status={n.status} />
                    <span className="text-xs text-ink-muted">{tanggalPendek(n.tanggalIso, false)} · {n.waktu}</span>
                  </div>
                  <h3 className="font-heading text-lg font-bold text-ink md:text-xl dark:text-foreground">{n.judul}</h3>
                  <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-ink-muted">
                    <li className="flex items-center gap-1.5"><MapPin className="size-4 shrink-0" aria-hidden />{n.tempat}</li>
                    <li className="flex items-center gap-1.5"><User className="size-4 shrink-0" aria-hidden />Notulis: {n.notulis}</li>
                    <li className="flex items-center gap-1.5"><Users className="size-4 shrink-0" aria-hidden />{n.jumlahPeserta} peserta</li>
                  </ul>
                  {n.sesi.length > 0 && (
                    <ol className="space-y-3">
                      {n.sesi.map((s, i) => (
                        <li key={i} className="rounded-2xl bg-green-50 p-4 dark:bg-white/5">
                          <p className="text-[11px] font-semibold tracking-wider text-brand-green-deep dark:text-brand-gold-soft">TEMA</p>
                          <p className="mt-1 font-semibold text-ink dark:text-foreground">{s.tema}</p>
                          <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-muted">
                            <Mic className="size-4 shrink-0 text-brand-green" aria-hidden />
                            <span>Narasumber: <span className="font-medium text-ink dark:text-foreground">{s.pengisi}</span></span>
                          </p>
                          {s.isi && <SesiIsi isi={s.isi} />}
                        </li>
                      ))}
                    </ol>
                  )}
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
                    <MaybeLink href={n.driveUrl} label={`Lihat notula ${n.judul}`} className="bg-brand-green-deep text-white hover:bg-brand-green-deep/90">
                      <FileText className="size-4" aria-hidden /> Lihat notula lengkap
                    </MaybeLink>
                  </div>
                </article>
              ))}
            </section>
          ))}
        </div>
      </div>

      <CatatanPublikasi>
        Notula berstatus Draf masih dapat berubah hingga disahkan pada Sidang Pleno. Gunakan versi Final sebagai acuan tindak lanjut.
      </CatatanPublikasi>
    </div>
  );
}
