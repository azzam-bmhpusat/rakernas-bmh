"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { CalendarClock, MapPin, Search, X } from "lucide-react";
import { cn } from "cn";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { Badge } from "@/components/ui/badge";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { arrivalDateKey, formatArrivalShort, whatsappLink } from "@/lib/profile-contact";

export type Peserta = {
  id: string;
  nama: string | null;
  perwakilan_daerah: string | null;
  rencana_kedatangan: string | null;
  no_whatsapp: string | null;
};

/** Peserta yang namanya memuat `query` (tanpa beda huruf besar/kecil); query kosong = semua. */
export function filterPeserta(peserta: Peserta[], query: string): Peserta[] {
  const q = query.trim().toLowerCase();
  if (!q) return peserta;
  return peserta.filter((p) => (p.nama ?? "").toLowerCase().includes(q));
}

function Empty({ children }: { children: string }) {
  return <span className="text-ink-muted italic">{children}</span>;
}

/** Warna label per tanggal kedatangan; dipakai berurutan, berputar bila tanggal lebih banyak. */
const ARRIVAL_COLORS = [
  "bg-sky-100 text-sky-800 ring-sky-200 dark:bg-sky-950 dark:text-sky-200 dark:ring-sky-800",
  "bg-red-100 text-red-800 ring-red-200 dark:bg-red-950 dark:text-red-200 dark:ring-red-800",
  "bg-amber-100 text-amber-900 ring-amber-200 dark:bg-amber-950 dark:text-amber-200 dark:ring-amber-800",
  "bg-fuchsia-100 text-fuchsia-800 ring-fuchsia-200 dark:bg-fuchsia-950 dark:text-fuchsia-200 dark:ring-fuchsia-800",
  "bg-violet-100 text-violet-800 ring-violet-200 dark:bg-violet-950 dark:text-violet-200 dark:ring-violet-800",
  "bg-teal-100 text-teal-800 ring-teal-200 dark:bg-teal-950 dark:text-teal-200 dark:ring-teal-800",
  "bg-orange-100 text-orange-800 ring-orange-200 dark:bg-orange-950 dark:text-orange-200 dark:ring-orange-800",
  "bg-indigo-100 text-indigo-800 ring-indigo-200 dark:bg-indigo-950 dark:text-indigo-200 dark:ring-indigo-800",
] as const;

/** Tanggal kedatangan (WIB) -> kelas warna; tanggal sama = warna sama, urut dari tanggal terawal. */
export function arrivalColorMap(peserta: Peserta[]): Map<string, string> {
  const keys = [...new Set(peserta.map((p) => arrivalDateKey(p.rencana_kedatangan)).filter((k) => k !== null))].sort();
  return new Map(keys.map((k, i) => [k, ARRIVAL_COLORS[i % ARRIVAL_COLORS.length]]));
}

function ArrivalBadge({ iso, colors }: { iso: string | null; colors: Map<string, string> }) {
  const label = formatArrivalShort(iso);
  if (!label) return <Empty>Belum diisi</Empty>;
  return (
    <Badge className={cn("h-auto whitespace-normal tabular-nums ring-1 ring-inset", colors.get(arrivalDateKey(iso)!))}>
      {label}
    </Badge>
  );
}

function WaLink({ no, nama, className }: { no: string | null; nama: string; className?: string }) {
  const href = whatsappLink(no);
  if (!href) return <Empty>-</Empty>;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Chat WhatsApp ${nama} di ${no} (tab baru)`}
      className={cn(
        "inline-flex max-w-full items-center gap-1.5 font-medium text-brand-green-deep hover:underline dark:text-brand-gold-soft",
        className,
      )}
    >
      <WhatsAppIcon className="size-4 shrink-0 text-[#25D366]" />
      <span className="wrap-anywhere">{no}</span>
    </a>
  );
}

/** Daftar kedatangan dengan pencarian nama (kartu di HP, tabel di tablet & desktop). */
export function KedatanganList({ peserta }: { peserta: Peserta[] }) {
  const [query, setQuery] = useState("");
  const deferred = useDeferredValue(query);
  const hasil = filterPeserta(peserta, deferred);
  // Dari seluruh peserta, agar warna tidak berubah saat mencari.
  const colors = useMemo(() => arrivalColorMap(peserta), [peserta]);

  return (
    <div className="space-y-4">
      <InputGroup className="h-11 bg-white">
        <InputGroupAddon>
          <Search aria-hidden />
        </InputGroupAddon>
        <InputGroupInput
          type="text"
          inputMode="search"
          enterKeyHint="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari nama peserta…"
          aria-label="Cari nama peserta"
          className="text-base"
        />
        {query && (
          <InputGroupAddon align="inline-end">
            <InputGroupButton size="icon-xs" onClick={() => setQuery("")} aria-label="Hapus pencarian">
              <X />
            </InputGroupButton>
          </InputGroupAddon>
        )}
      </InputGroup>

      {hasil.length === 0 ? (
        <p role="status" className="rounded-3xl border border-line bg-white p-8 text-center text-ink-muted shadow-sm">
          Tidak ada peserta dengan nama “{deferred.trim()}”.
        </p>
      ) : (
        <>
          {/* Mobile: kartu, tanpa tabel agar tidak ada scroll horizontal. */}
          <ul className="space-y-3 md:hidden">
            {hasil.map((p) => {
              const nama = p.nama?.trim() || "Tanpa nama";
              return (
                <li key={p.id} className="rounded-2xl border border-line bg-white p-4 shadow-sm">
                  <p className="wrap-anywhere font-semibold text-ink">{nama}</p>
                  <dl className="mt-2 space-y-1.5 text-sm">
                    <div className="flex items-start gap-2">
                      <dt><MapPin className="mt-0.5 size-4 text-ink-muted" aria-label="Perwakilan daerah" /></dt>
                      <dd className="min-w-0 wrap-anywhere text-ink">{p.perwakilan_daerah || <Empty>Belum diisi</Empty>}</dd>
                    </div>
                    <div className="flex items-start gap-2">
                      <dt><CalendarClock className="mt-0.5 size-4 text-ink-muted" aria-label="Rencana kedatangan" /></dt>
                      <dd className="min-w-0"><ArrivalBadge iso={p.rencana_kedatangan} colors={colors} /></dd>
                    </div>
                  </dl>
                  {whatsappLink(p.no_whatsapp) && (
                    <div className="mt-3 border-t border-line pt-3 text-sm">
                      <WaLink no={p.no_whatsapp} nama={nama} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          {/* Tablet & desktop: tabel lebar tetap; sel membungkus teks, bukan melebar. */}
          <div className="hidden overflow-hidden rounded-3xl border border-line bg-white shadow-sm md:block">
            <table className="w-full table-fixed text-left text-sm">
              <thead className="bg-secondary/70 text-xs font-semibold tracking-wide text-ink-muted uppercase">
                <tr>
                  <th scope="col" className="w-12 px-4 py-3">No</th>
                  <th scope="col" className="px-4 py-3">Nama</th>
                  <th scope="col" className="px-4 py-3">Perwakilan Daerah</th>
                  <th scope="col" className="px-4 py-3">Rencana Kedatangan</th>
                  <th scope="col" className="w-[22%] px-4 py-3">WhatsApp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {hasil.map((p, i) => {
                  const nama = p.nama?.trim() || "Tanpa nama";
                  return (
                    <tr key={p.id} className="align-top">
                      <td className="px-4 py-3 text-ink-muted tabular-nums">{i + 1}</td>
                      <td className="px-4 py-3 font-semibold wrap-anywhere text-ink">{nama}</td>
                      <td className="px-4 py-3 wrap-anywhere text-ink">{p.perwakilan_daerah || <Empty>Belum diisi</Empty>}</td>
                      <td className="px-4 py-3"><ArrivalBadge iso={p.rencana_kedatangan} colors={colors} /></td>
                      <td className="px-4 py-3"><WaLink no={p.no_whatsapp} nama={nama} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
