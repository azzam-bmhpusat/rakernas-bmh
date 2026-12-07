"use client";

import { useEffect, useState } from "react";
import { cn } from "cn";
import { Skeleton } from "@/components/ui/skeleton";

type HariRamai = { day_int: number; day_text: string; hours: number[] };

const LABEL_HARI = ["SEN", "SEL", "RAB", "KAM", "JUM", "SAB", "MIN"];
const NAMA_HARI = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
// Urutan jam seperti Google: 06.00 sampai 03.00 dini hari.
const URUTAN_JAM = [...Array.from({ length: 18 }, (_, i) => i + 6), 0, 1, 2, 3];

/** getDay(): 0 = Minggu -> format BestTime (0 = Senin). */
const hariIni = () => (new Date().getDay() + 6) % 7;

// Tinggi batang skeleton (%), satu per jam di URUTAN_JAM: pola ramai siang-sore yang khas.
const TINGGI_SKELETON = [15, 25, 35, 45, 55, 65, 70, 65, 55, 50, 55, 65, 75, 80, 70, 55, 40, 25, 15, 10, 8, 5];

/** Placeholder seukuran chart agar isi drawer tidak melompat saat data datang. */
function JamRamaiSkeleton() {
  return (
    <div role="status" aria-busy="true" className="rounded-xl border border-line p-3">
      <span className="sr-only">Memuat jam ramai…</span>
      <div aria-hidden="true" className="mb-3 flex justify-between">
        {LABEL_HARI.map((label) => (
          <Skeleton key={label} className="h-8 w-7" />
        ))}
      </div>
      <div aria-hidden="true" className="flex h-28 items-end gap-[3px]">
        {URUTAN_JAM.map((jam, i) => (
          <Skeleton key={jam} data-bar="" className="flex-1 rounded-sm" style={{ height: `${TINGGI_SKELETON[i]}%` }} />
        ))}
      </div>
      <div aria-hidden="true" className="mt-1 flex justify-between">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-[15px] w-3" />
        ))}
      </div>
    </div>
  );
}

export function JamRamaiChart({ tempat }: { tempat: string }) {
  const [state, setState] = useState<{ tempat: string; week: HariRamai[] | null; error: boolean } | null>(null);
  const [hari, setHari] = useState(hariIni);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/jam-ramai?${new URLSearchParams({ tempat })}`, { signal: controller.signal })
      .then((r) => r.json())
      .then((d) => setState({ tempat, week: Array.isArray(d.week) ? d.week : null, error: !Array.isArray(d.week) }))
      .catch((err) => {
        if (err?.name !== "AbortError") setState({ tempat, week: null, error: true });
      });
    return () => controller.abort();
  }, [tempat]);

  // Abaikan hasil tempat sebelumnya saat drawer pindah tempat.
  const current = state?.tempat === tempat ? state : null;

  if (!current) return <JamRamaiSkeleton />;
  if (current.error || !current.week) {
    return <p className="rounded-xl bg-muted px-3 py-2.5 text-[13px] text-ink-muted">Data jam ramai belum tersedia untuk tempat ini.</p>;
  }

  const hours = current.week.find((d) => d.day_int === hari)?.hours ?? [];
  const jamSekarang = hari === hariIni() ? new Date().getHours() : -1;

  return (
    <div className="rounded-xl border border-line p-3">
      <div role="group" aria-label="Pilih hari" className="mb-3 flex justify-between text-[11px]">
        {LABEL_HARI.map((label, i) => (
          <button
            key={label}
            type="button"
            onClick={() => setHari(i)}
            aria-pressed={hari === i}
            aria-label={NAMA_HARI[i]}
            className={cn(
              "min-h-8 border-b-2 px-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              hari === i ? "border-primary font-bold text-primary" : "border-transparent text-ink-muted hover:text-primary",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {hours.length === 0 ? (
        <p className="py-6 text-center text-[13px] text-ink-muted">Tidak ada data untuk hari {NAMA_HARI[hari]}.</p>
      ) : (
        <>
          <ul aria-label={`Tingkat keramaian hari ${NAMA_HARI[hari]}`} className="flex h-28 items-end gap-[3px]">
            {URUTAN_JAM.map((jam) => {
              const val = hours[jam] ?? 0;
              const label = `${String(jam).padStart(2, "0")}.00`;
              return (
                <li
                  key={jam}
                  title={`${label} — ${val}%`}
                  aria-label={`${label}: ${val}%${jam === jamSekarang ? " (sekarang)" : ""}`}
                  className={cn("flex-1 rounded-sm", jam === jamSekarang ? "bg-primary" : "bg-primary/25")}
                  style={{ height: `${Math.max(val, 2)}%` }}
                />
              );
            })}
          </ul>
          <div aria-hidden="true" className="mt-1 flex justify-between text-[10px] text-ink-muted">
            <span>06</span><span>09</span><span>12</span><span>15</span>
            <span>18</span><span>21</span><span>00</span><span>03</span>
          </div>
        </>
      )}
    </div>
  );
}
