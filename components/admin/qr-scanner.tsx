"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Html5Qrcode, Html5QrcodeSupportedFormats } from "html5-qrcode";
import { toast } from "sonner";
import { AlertCircle, CheckCircle2, ScanLine, Volume2, VolumeX, XCircle } from "lucide-react";
import { recordScan, setVerificationVolume, type ScanResult } from "@/app/(admin)/scan-absen/actions";
import { DEFAULT_SCAN_VOLUME, clampVolume, hariLabel } from "@/lib/qr-verification";
import { playScanSound, unlockScanSound, type ScanSound } from "@/lib/scan-sound";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "cn";

type Session = { id: number; nama: string; aktif: boolean };

const COOLDOWN_MS = 2500;
const SCAN_TOAST_ID = "scan-absen-result";
const VOLUME_KEY = "scan-verify-volume";
const VOLUME_DEBOUNCE_MS = 250;

const SOUND_BY_STATUS: Record<ScanResult["status"], ScanSound> = { ok: "success", already: "already", error: "fail" };

/** "Masuk Setelah Isoma · Hari Kedua" */
function sessionText(res: { sesi: string; hari: number | null }): string {
  return [res.sesi, hariLabel(res.hari)].filter(Boolean).join(" · ");
}

/** Slider remote: mengatur volume bunyi di layar Verifikasi QR (videotron), bukan di HP ini. */
function VerificationVolume() {
  const [percent, setPercent] = useState(Math.round(DEFAULT_SCAN_VOLUME * 100));
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    // Dibaca setelah mount agar render server & klien sama.
    const first = setTimeout(() => {
      try {
        const raw = localStorage.getItem(VOLUME_KEY);
        if (raw != null) setPercent(Math.round(clampVolume(Number(raw)) * 100));
      } catch {}
    }, 0);
    return () => {
      clearTimeout(first);
      clearTimeout(timer.current);
    };
  }, []);

  const onChange = (next: number) => {
    setPercent(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      const volume = next / 100;
      try {
        localStorage.setItem(VOLUME_KEY, String(volume));
      } catch {}
      try {
        const res = await setVerificationVolume(volume);
        if (!res.ok) toast.error("Volume layar verifikasi gagal dikirim.", { id: "scan-volume" });
      } catch {
        toast.error("Koneksi bermasalah. Volume belum terkirim.", { id: "scan-volume" });
      }
    }, VOLUME_DEBOUNCE_MS);
  };

  const Icon = percent === 0 ? VolumeX : Volume2;
  return (
    <div className="min-w-0 space-y-2.5 rounded-2xl border border-line bg-white p-4 shadow-2xs sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor="scan-volume" className="font-heading text-sm font-bold text-primary">
          Volume Layar Verifikasi
        </Label>
        <span className="font-heading text-sm font-bold text-primary tabular-nums">{percent}%</span>
      </div>
      <div className="flex min-h-10 items-center gap-3">
        <Icon className="size-4 shrink-0 text-brand-green-text" aria-hidden="true" />
        <input
          id="scan-volume"
          type="range"
          min={0}
          max={100}
          step={5}
          value={percent}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-describedby="scan-volume-help"
          aria-valuetext={`${percent} persen`}
          className="h-9 min-w-0 flex-1 cursor-pointer accent-primary"
        />
      </div>
      <p id="scan-volume-help" className="hidden text-xs leading-relaxed text-ink-muted sm:block">
        Mengatur bunyi di layar Verifikasi QR (videotron). Layar berbunyi sekali sebagai contoh.
      </p>
    </div>
  );
}

interface RecentScanEntry {
  id: string;
  nama: string;
  daerah: string;
  status: "ok" | "already";
  time: string;
}

const wibShortFmt = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/**
 * Antrean pembersihan kamera. Scanner baru (mis. remount Strict Mode) menunggu scanner lama berhenti,
 * agar `<video>` lama tidak dihapus saat `play()`-nya masih berjalan (AbortError).
 */
let scannerTeardown: Promise<unknown> = Promise.resolve();

export function QrScanner({ sessions }: { sessions: Session[] }) {
  const isMobile = useIsMobile();
  const [sessionId, setSessionId] = useState<number | null>(sessions.find((s) => s.aktif)?.id ?? sessions[0]?.id ?? null);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [recentScans, setRecentScans] = useState<RecentScanEntry[]>([]);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const busy = useRef(false);
  const last = useRef<{ token: string; at: number } | null>(null);
  const sessionRef = useRef(sessionId);
  useEffect(() => {
    sessionRef.current = sessionId;
  }, [sessionId]);

  // Browser menahan audio sampai ada interaksi; ketukan pertama di halaman (mis. pilih sesi) membukanya.
  useEffect(() => {
    const unlock = () => {
      void unlockScanSound().then((ok) => {
        if (ok) {
          document.removeEventListener("pointerdown", unlock);
          document.removeEventListener("keydown", unlock);
        }
      });
    };
    document.addEventListener("pointerdown", unlock);
    document.addEventListener("keydown", unlock);
    return () => {
      document.removeEventListener("pointerdown", unlock);
      document.removeEventListener("keydown", unlock);
    };
  }, []);

  const showResult = useEffectEvent((res: ScanResult) => {
    setResult(res);
    if (res.status !== "error") {
      const nowStr = wibShortFmt.format(new Date()).replace(/\./g, ":");
      setRecentScans((prev) =>
        [
          {
            id: `${Date.now()}-${res.nama}`,
            nama: res.nama,
            daerah: res.daerah,
            status: res.status,
            time: nowStr,
          },
          ...prev,
        ].slice(0, 3)
      );
    }
    playScanSound(SOUND_BY_STATUS[res.status]);
    if (!isMobile) return;

    const options = { id: SCAN_TOAST_ID, duration: 5000, position: "top-center" as const };
    if (res.status === "error") {
      toast.error(res.message, { ...options, description: "" });
      return;
    }

    const details = { ...options, description: `${res.nama} — ${res.daerah} · ${sessionText(res)}` };
    if (res.status === "ok") {
      toast.success("Hadir tercatat", details);
    } else {
      toast.warning("Sudah tercatat sebelumnya", details);
    }
  });

  useEffect(() => {
    if (!isMobile) toast.dismiss(SCAN_TOAST_ID);
    return () => { toast.dismiss(SCAN_TOAST_ID); };
  }, [isMobile]);

  useEffect(() => {
    // Hanya QR + BarcodeDetector native (Android Chrome) bila tersedia: deteksi jauh lebih cepat & akurat.
    const scanner = new Html5Qrcode("qr-reader", {
      verbose: false,
      formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
      useBarCodeDetectorIfSupported: true,
      experimentalFeatures: { useBarCodeDetectorIfSupported: true },
    });
    let disposed = false;
    let cooldownTimer: ReturnType<typeof setTimeout> | undefined;
    const startPromise = scannerTeardown
      .then(() => {
        if (disposed) return;
        return scanner.start(
            { facingMode: "environment" },
            {
              fps: 15,
              // Area pindai mengikuti ukuran kamera (80% sisi terpendek), bukan 240px tetap.
              qrbox: (w, h) => {
                const size = Math.max(160, Math.floor(Math.min(w, h) * 0.8));
                return { width: size, height: size };
              },
              // Resolusi lebih tinggi agar modul QR di layar HP terbaca tajam.
              videoConstraints: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
            },
            async (text) => {
              const now = Date.now();
              if (disposed || busy.current || sessionRef.current == null) return;
              if (last.current && last.current.token === text && now - last.current.at < COOLDOWN_MS * 2) return;
              busy.current = true;
              last.current = { token: text, at: now };
              try {
                const res = await recordScan(text, sessionRef.current);
                if (disposed) return;
                showResult(res);
                navigator.vibrate?.(res.status === "ok" ? 120 : [80, 60, 80]);
              } catch {
                if (!disposed) showResult({ status: "error", message: "Koneksi bermasalah. Coba lagi." });
              } finally {
                if (!disposed) cooldownTimer = setTimeout(() => (busy.current = false), COOLDOWN_MS);
              }
            },
            () => {},
          );
      })
      .catch(() => {
        if (!disposed) setCameraError("Kamera tidak dapat dibuka. Izinkan akses kamera dan pastikan memakai HTTPS.");
      });
    return () => {
      disposed = true;
      clearTimeout(cooldownTimer);
      busy.current = false;
      // Tunggu start() selesai (sukses/gagal) sebelum menghentikan kamera dan menghapus <video>.
      scannerTeardown = startPromise.then(() => scanner.stop()).catch(() => {});
    };
  }, []);

  const selectedSession = sessions.find((s) => s.id === sessionId);

  const renderSessionPicker = (idSuffix: string) => (
    <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor={`scan-session${idSuffix}`} className="font-heading text-sm font-bold text-primary">
              Sesi Absensi Aktif
            </Label>
            {selectedSession && (
              <span
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-[10px] font-bold",
                  selectedSession.aktif
                    ? "bg-green-100 text-brand-green-deep"
                    : "bg-surface text-ink-muted"
                )}
              >
                {selectedSession.aktif ? "Buka" : "Ditutup"}
              </span>
            )}
          </div>
          <Select
            items={sessions.map((s) => ({ value: s.id, label: `${s.nama}${s.aktif ? "" : " (ditutup)"}` }))}
            value={sessionId}
            onValueChange={setSessionId}
            disabled={sessions.length === 0}
          >
            <SelectTrigger
              id={`scan-session${idSuffix}`}
              aria-describedby={`scan-session-help${idSuffix}`}
              className="w-full min-w-0 rounded-xl border-line bg-surface px-3 data-[size=default]:h-11"
            >
              <SelectValue className="min-w-0 truncate" placeholder={sessions.length ? "Pilih sesi" : "Belum ada sesi"} />
            </SelectTrigger>
            <SelectContent align="start" alignItemWithTrigger={false} className="max-h-[min(20rem,var(--available-height))] p-1">
              {sessions.map((s) => (
                <SelectItem key={s.id} value={s.id} className="min-h-11 cursor-pointer py-2 pr-8 pl-3 [&>div]:min-w-0 [&>div]:shrink [&>div]:whitespace-normal">
                  {s.nama}{s.aktif ? "" : " (ditutup)"}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p
            id={`scan-session-help${idSuffix}`}
            className={cn(
              "text-xs leading-relaxed text-ink-muted",
              sessions.length > 0 && "hidden md:block",
            )}
          >
            {sessions.length ? "Pastikan sesi sesuai sebelum memindai QR peserta." : "Tambahkan sesi terlebih dahulu melalui Kelola Sesi Acara."}
          </p>
    </div>
  );

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start xl:gap-5">
      {/* 1. Sesi Absensi Aktif: kartu sendiri di desktop (kanan atas); di mobile menyatu dengan kartu kamera */}
      <div className="hidden min-w-0 rounded-2xl border border-line bg-white p-4 shadow-2xs sm:p-5 xl:col-start-2 xl:row-start-1 xl:block">
        {renderSessionPicker("")}
      </div>

      {/* 2. Viewfinder Kamera + Kartu Hasil Scan Instan (Kiri di Desktop) */}
      <div className="min-w-0 space-y-4 xl:col-start-1 xl:row-span-3 xl:row-start-1">
        <div className="space-y-3 rounded-2xl border border-line bg-white p-4 shadow-2xs sm:p-5">
          <div className="border-b border-line pb-4 xl:hidden">{renderSessionPicker("-m")}</div>
          <div className="hidden items-center justify-between gap-2 sm:flex">
            <span className="inline-flex items-center gap-2 font-heading text-sm font-bold text-primary">
              <ScanLine className="size-4 text-brand-green-text" aria-hidden="true" />
              Kamera Pemindai QR
            </span>
            <span className="rounded-lg border border-line bg-surface px-2.5 py-1 text-[11px] font-medium text-ink-muted">
              Auto Focus
            </span>
          </div>

          <div
            id="qr-reader"
            className="min-h-60 w-full overflow-hidden rounded-2xl border-2 border-brand-green/40 bg-brand-green-night sm:min-h-[340px]"
          />

          {cameraError ? (
            <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm leading-relaxed text-danger">
              {cameraError}
            </p>
          ) : (
            <p className="text-center text-xs leading-relaxed text-ink-muted">
              Posisikan QR di dalam bingkai kamera. Hasil scan tercatat otomatis ke sesi aktif.
            </p>
          )}
        </div>

        {result && (
          <div
            role="status"
            aria-live="polite"
            className={cn(
              "flex items-center gap-3.5 rounded-2xl border p-4 shadow-2xs",
              result.status === "ok" && "border-brand-green/35 bg-green-100/50 text-primary",
              result.status === "already" && "border-brand-gold/45 bg-gold-50 text-brand-gold-text",
              result.status === "error" && "border-red-200 bg-red-50 text-danger"
            )}
          >
            <span
              className={cn(
                "flex size-10 shrink-0 items-center justify-center rounded-xl",
                result.status === "ok" && "bg-brand-green text-white",
                result.status === "already" && "bg-brand-gold text-brand-green-night",
                result.status === "error" && "bg-danger text-white"
              )}
            >
              {result.status === "ok" ? (
                <CheckCircle2 className="size-5" aria-hidden="true" />
              ) : result.status === "already" ? (
                <AlertCircle className="size-5" aria-hidden="true" />
              ) : (
                <XCircle className="size-5" aria-hidden="true" />
              )}
            </span>

            <div className="min-w-0 flex-1">
              {result.status === "error" ? (
                <>
                  <p className="text-xs font-bold uppercase tracking-wide">Scan Gagal</p>
                  <p className="mt-0.5 text-sm font-semibold">{result.message}</p>
                </>
              ) : (
                <>
                  <p className="text-xs font-semibold">
                    {result.status === "ok" ? "Hadir Tercatat" : "Sudah Tercatat Sebelumnya"} &bull; {sessionText(result)}
                  </p>
                  <p className="mt-0.5 truncate font-heading text-base font-bold text-primary">
                    {result.nama}
                  </p>
                  <p className="truncate text-xs text-ink-muted">{result.daerah}</p>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 3. Volume Layar Verifikasi */}
      <div className="xl:col-start-2 xl:row-start-2">
        <VerificationVolume />
      </div>

      {/* 4. 3 Scan Terakhir */}
      <div className="space-y-3 rounded-2xl border border-line bg-white p-4 shadow-2xs sm:p-5 xl:col-start-2 xl:row-start-3">
        <h2 className="font-heading text-sm font-bold text-primary">3 Scan Terakhir</h2>
        {recentScans.length === 0 ? (
          <p className="py-3 text-xs text-ink-muted">
            Belum ada pemindaian pada sesi layar ini.
          </p>
        ) : (
          <div className="divide-y divide-line/60">
            {recentScans.map((entry) => (
              <div key={entry.id} className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-primary">{entry.nama}</p>
                  <p className="truncate text-[11px] text-ink-muted">{entry.daerah}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                      entry.status === "ok"
                        ? "bg-green-100 text-brand-green-deep"
                        : "bg-gold-100 text-brand-gold-text"
                    )}
                  >
                    {entry.status === "ok" ? "Hadir" : "Sudah"}
                  </span>
                  <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                    {entry.time}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
