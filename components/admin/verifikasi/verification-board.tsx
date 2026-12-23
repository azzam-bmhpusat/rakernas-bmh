"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Maximize2, Minimize2, ScanLine, Volume2, VolumeX } from "lucide-react";
import { UserAvatar } from "@/components/auth/user-avatar";
import { formatWibClock } from "@/lib/display-helpers";
import { kategoriLabel } from "@/lib/attendance-export";
import { clockOf } from "@/lib/live-attendance-model";
import type { QrVerification, VerificationStatus } from "@/lib/qr-verification";
import { cn } from "cn";
import { useQrVerification, type VerifyStatus } from "./use-qr-verification";

/*
 * Chrome: satu ramp netral gelap yang hanya sedikit condong hijau; aksen emas brand dipakai hemat.
 * Momen: kartu tanda peserta (kertas krem + strip hijau-emas BMH) dengan cap kehadiran berwarna status.
 */

const STATUS: Record<VerificationStatus, { stamp: string; label: string; ink: string; dot: string }> = {
  ok: { stamp: "Hadir", label: "Hadir tercatat", ink: "text-[#1d7a46] border-[#1d7a46]", dot: "bg-[#4cc38a]" },
  already: { stamp: "Sudah hadir", label: "Sudah tercatat sebelumnya", ink: "text-[#a8661a] border-[#a8661a]", dot: "bg-[#e0a84a]" },
  error: { stamp: "Ditolak", label: "QR ditolak", ink: "text-[#b42d2d] border-[#b42d2d]", dot: "bg-[#e5484d]" },
};

const LINK_TEXT: Record<VerifyStatus, string> = {
  connecting: "Menghubungkan",
  live: "Realtime",
  reconnecting: "Menyambung ulang",
};

/** Layar Verifikasi QR Code: identitas + foto peserta muncul setiap admin men-scan QR. */
export function VerificationBoard({
  eventName,
  logoUrl,
  channelName,
}: {
  eventName: string;
  logoUrl?: string;
  channelName?: string;
}) {
  const { status, current, history, volume, soundReady, enableSound } = useQrVerification(channelName);

  return (
    <main data-theme="dark" className="flex h-dvh flex-col overflow-hidden bg-[#0f1211] text-[#eceeea]">
      <BoardHeader eventName={eventName} logoUrl={logoUrl} status={status} volume={volume} soundReady={soundReady} enableSound={enableSound} />

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-8 p-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:p-8">
        <section aria-live="polite" aria-label="Hasil scan terbaru" className="flex min-h-0 items-center justify-center">
          {current ? <DelegateBadge key={current.id} item={current} eventName={eventName} logoUrl={logoUrl} /> : <IdleState />}
        </section>
        <HistoryPanel history={history} />
      </div>
    </main>
  );
}

function BoardHeader({
  eventName,
  logoUrl,
  status,
  volume,
  soundReady,
  enableSound,
}: {
  eventName: string;
  logoUrl?: string;
  status: VerifyStatus;
  volume: number;
  soundReady: boolean;
  enableSound: () => Promise<boolean>;
}) {
  const [clock, setClock] = useState("");
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const update = () => setClock(formatWibClock());
    const first = setTimeout(update, 0);
    const id = setInterval(update, 1000);
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => {
      clearTimeout(first);
      clearInterval(id);
      document.removeEventListener("fullscreenchange", onChange);
    };
  }, []);

  const toggleFullscreen = async () => {
    void enableSound();
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch (err) {
      console.error("Gagal mengubah mode layar:", err);
    }
  };

  return (
    <header className="flex h-18 shrink-0 items-center justify-between gap-4 border-b border-white/8 px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <Image src={logoUrl ?? "/no-bg-white-logo.png"} alt={logoUrl ? `Logo ${eventName}` : "Logo Rapat Kerja BMH"} width={578} height={432} className="h-10 w-auto max-w-32 shrink-0 object-contain" preload />
        <div className="min-w-0">
          <h1 className="font-heading text-lg leading-6 font-semibold">Verifikasi QR Code</h1>
          <p className="truncate text-[13px] leading-5 text-[#a5aca8]">{eventName}</p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-6">
        <p className="hidden items-center gap-2 text-[13px] text-[#a5aca8] sm:flex">
          <span aria-hidden="true" className={cn("size-2 rounded-full", status === "live" ? "bg-[#4cc38a]" : "bg-[#e0a84a]")} />
          {LINK_TEXT[status]}
        </p>
        <p className="text-xl font-medium tabular-nums" suppressHydrationWarning>
          {clock || "--:--:--"}
        </p>
        {soundReady ? (
          <p
            className="flex h-10 items-center gap-2 rounded-[10px] border border-white/8 bg-[#1c211f] px-3 text-[13px] tabular-nums text-[#a5aca8]"
            aria-label={`Volume suara ${Math.round(volume * 100)} persen`}
            title="Volume diatur dari halaman Scan QR Absensi"
          >
            {volume === 0 ? (
              <VolumeX className="size-[18px]" strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <Volume2 className="size-[18px]" strokeWidth={1.5} aria-hidden="true" />
            )}
            {Math.round(volume * 100)}%
          </p>
        ) : (
          <button
            type="button"
            onClick={() => void enableSound()}
            className="flex h-10 items-center gap-2 rounded-[10px] border border-brand-gold-soft/60 bg-[#1c211f] px-3 text-[13px] font-medium text-brand-gold-soft transition-colors duration-150 hover:bg-[#242a28] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold-soft active:scale-[0.97]"
          >
            <VolumeX className="size-[18px]" strokeWidth={1.5} aria-hidden="true" />
            Aktifkan suara
          </button>
        )}
        <button
          type="button"
          onClick={toggleFullscreen}
          aria-label={isFullscreen ? "Keluar dari layar penuh" : "Tampilkan layar penuh"}
          title={isFullscreen ? "Keluar layar penuh" : "Layar penuh"}
          className="flex size-10 items-center justify-center rounded-[10px] border border-white/8 bg-[#1c211f] text-[#a5aca8] transition-colors duration-150 hover:bg-[#242a28] hover:text-[#eceeea] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold-soft active:scale-[0.97]"
        >
          {isFullscreen ? <Minimize2 className="size-[18px]" strokeWidth={1.5} aria-hidden="true" /> : <Maximize2 className="size-[18px]" strokeWidth={1.5} aria-hidden="true" />}
        </button>
      </div>
    </header>
  );
}

function IdleState() {
  return (
    <div className="flex flex-col items-center gap-6 text-center">
      <div className="flex size-32 items-center justify-center rounded-[20px] border border-white/8 bg-[#151918]">
        <ScanLine className="size-16 text-[#858c88]" strokeWidth={1.25} aria-hidden="true" />
      </div>
      <div className="space-y-2">
        <p className="font-heading text-3xl font-medium">Menunggu scan QR</p>
        <p className="mx-auto max-w-md text-[15px] leading-6 text-[#a5aca8]">
          Kartu peserta tampil di sini begitu admin memindai QR di halaman Scan QR Absensi.
        </p>
      </div>
    </div>
  );
}

/** Kartu tanda peserta: momen utama layar. */
function DelegateBadge({ item, eventName, logoUrl }: { item: QrVerification; eventName: string; logoUrl?: string }) {
  const ui = STATUS[item.status];
  const rejected = item.status === "error";
  const nama = rejected ? "QR tidak dikenali" : (item.nama ?? "Tanpa nama");
  const daerah = item.daerah && item.daerah !== "-" ? item.daerah : null;

  return (
    <article
      aria-label={`${ui.label}: ${nama}`}
      className="relative w-full max-w-[60rem] overflow-hidden rounded-[20px] bg-[#f6f1e6] text-[#1f1b16] shadow-[0_24px_64px_rgba(0,0,0,0.45)] motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-3 motion-safe:duration-500 motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)]"
    >
      {/* Strip atas: lubang lanyard + identitas acara */}
      <div className="relative flex h-20 items-end justify-between gap-4 bg-brand-green-deep px-8 pb-4 text-white">
        <div className="flex min-w-0 items-center gap-3">
          <Image src={logoUrl ?? "/no-bg-white-logo.png"} alt="" width={578} height={432} className="h-8 w-auto max-w-24 shrink-0 object-contain" />
          <p className="truncate text-sm font-medium">{eventName}</p>
        </div>
        <span aria-hidden="true" className="absolute top-3 left-1/2 h-3 w-16 -translate-x-1/2 rounded-full bg-[#0f1211]/70" />
        <p className="shrink-0 text-[13px] text-white/70">Kartu peserta</p>
      </div>
      <div aria-hidden="true" className="h-1 bg-brand-gold" />

      <div className="flex flex-col items-center gap-8 p-8 sm:flex-row sm:items-start">
        <div className="relative shrink-0">
          <div className="aspect-[4/5] w-48 overflow-hidden rounded-xl bg-[#e9e2d3] sm:w-56 xl:w-72">
            {rejected ? (
              <div className="flex size-full items-center justify-center">
                <ScanLine className="size-16 text-[#b8ad99]" strokeWidth={1.25} aria-hidden="true" />
              </div>
            ) : (
              <UserAvatar
                src={item.avatarUrl}
                name={nama}
                className="size-full rounded-none bg-[#e9e2d3] font-heading text-7xl font-medium text-brand-green-deep"
              />
            )}
          </div>
          {/* Signature: cap kehadiran */}
          <div
            aria-hidden="true"
            className={cn(
              "absolute -right-8 -bottom-5 flex -rotate-[8deg] flex-col items-center rounded-lg border-[3px] bg-[#f6f1e6]/95 px-4 py-2 motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-110 motion-safe:delay-300 motion-safe:duration-200 motion-safe:fill-mode-backwards",
              ui.ink
            )}
          >
            <span className="font-heading text-2xl leading-7 font-semibold tracking-[0.08em] uppercase">{ui.stamp}</span>
            <span className="text-[13px] font-medium tabular-nums">{clockOf(item.at)} WIB</span>
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-6 self-stretch text-center sm:text-left">
          <div className="space-y-2">
            <p className="text-sm text-[#7b7266]">{rejected ? "Pesan pemindai" : "Nama peserta"}</p>
            <h2 className="font-heading text-4xl leading-[1.05] font-medium tracking-[-0.02em] [overflow-wrap:anywhere] xl:text-6xl xl:tracking-[-0.03em]">
              {nama}
            </h2>
          </div>

          {rejected ? (
            <p className="text-xl leading-8 text-[#5e554a]">{item.message}</p>
          ) : (
            <dl className="grid gap-4 sm:grid-cols-2">
              <Field label="Perwakilan daerah" value={daerah} />
              <Field label="Jabatan" value={item.jabatan || null} />
              <Field label="Sesi" value={item.sesi ?? null} />
              <Field label="Kategori" value={item.kategori ? kategoriLabel(item.kategori) : null} />
            </dl>
          )}
        </div>
      </div>
    </article>
  );
}

function Field({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="min-w-0 space-y-1">
      <dt className="text-[13px] text-[#7b7266]">{label}</dt>
      <dd className="text-lg leading-6 font-medium [overflow-wrap:anywhere] xl:text-xl">{value ?? "—"}</dd>
    </div>
  );
}

function HistoryPanel({ history }: { history: QrVerification[] }) {
  return (
    <aside aria-label="Riwayat scan terbaru" className="hidden min-h-0 flex-col gap-3 lg:flex">
      <h2 className="text-[13px] text-[#a5aca8]">Scan terbaru</h2>
      <div className="min-h-0 flex-1 rounded-2xl border border-white/8 bg-[#151918] p-2">
        {history.length === 0 ? (
          <p className="p-3 text-[13px] leading-5 text-[#858c88]">Belum ada scan sejak layar ini dibuka</p>
        ) : (
          <ol className="flex flex-col gap-1">
            {history.map((item, i) => {
              const ui = STATUS[item.status];
              const rejected = item.status === "error";
              const nama = rejected ? "QR ditolak" : (item.nama ?? "Tanpa nama");
              return (
                <li key={item.id} className={cn("flex h-16 items-center gap-3 rounded-lg px-3", i === 0 && "bg-[#1c211f]")}>
                  <UserAvatar
                    src={rejected ? null : item.avatarUrl}
                    name={nama}
                    initials={rejected ? "–" : undefined}
                    className="size-10 bg-[#242a28] text-sm font-medium text-[#a5aca8]"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm leading-5 font-medium">{nama}</p>
                    <p className="truncate text-[13px] leading-5 text-[#858c88]">{rejected ? item.message : item.daerah}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="text-xs text-[#858c88] tabular-nums">{clockOf(item.at)}</span>
                    <span aria-hidden="true" className={cn("size-2 rounded-full", ui.dot)} />
                    <span className="sr-only">{ui.label}</span>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </aside>
  );
}
