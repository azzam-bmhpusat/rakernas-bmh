"use client";

import { useDeferredValue, useState } from "react";
import { CalendarClock, MapPin, Search, X } from "lucide-react";
import { cn } from "cn";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { formatArrival, whatsappLink } from "@/lib/profile-contact";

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
                      <dd className="min-w-0 wrap-anywhere text-ink">{formatArrival(p.rencana_kedatangan) ?? <Empty>Belum diisi</Empty>}</dd>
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
                      <td className="px-4 py-3 wrap-anywhere text-ink">{formatArrival(p.rencana_kedatangan) ?? <Empty>Belum diisi</Empty>}</td>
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
