"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Html5Qrcode, Html5QrcodeSupportedFormats } from "html5-qrcode";
import { toast } from "sonner";
import { Volume2, VolumeX } from "lucide-react";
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
    <div className="min-w-0 space-y-2">
      <Label htmlFor="scan-volume" className="text-ink">Volume layar verifikasi</Label>
      <div className="flex min-h-11 items-center gap-3">
        <Icon className="size-5 shrink-0 text-ink-muted" aria-hidden="true" />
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
          className="h-11 min-w-0 flex-1 cursor-pointer accent-primary"
        />
        <span className="w-11 shrink-0 text-right text-sm font-medium tabular-nums text-ink">{percent}%</span>
      </div>
      <p id="scan-volume-help" className="text-xs leading-relaxed text-ink-muted">
        Mengatur bunyi di layar Verifikasi QR (videotron). Layar akan berbunyi sekali sebagai contoh.
      </p>
    </div>
  );
}

export function QrScanner({ sessions }: { sessions: Session[] }) {
  const isMobile = useIsMobile();
  const [sessionId, setSessionId] = useState<number | null>(sessions.find((s) => s.aktif)?.id ?? sessions[0]?.id ?? null);
  const [result, setResult] = useState<ScanResult | null>(null);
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
    let started = false;
    let disposed = false;
    let cooldownTimer: ReturnType<typeof setTimeout> | undefined;
    scanner
      .start(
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
      )
      .then(() => {
        started = true;
        if (disposed) scanner.stop().catch(() => {});
      })
      .catch(() => {
        if (!disposed) setCameraError("Kamera tidak dapat dibuka. Izinkan akses kamera dan pastikan memakai HTTPS.");
      });
    return () => {
      disposed = true;
      clearTimeout(cooldownTimer);
      busy.current = false;
      if (started) scanner.stop().catch(() => {});
    };
  }, []);

  return (
    <div className="min-w-0 space-y-5">
      <div className="min-w-0 space-y-2">
        <Label htmlFor="scan-session" className="text-ink">Sesi absensi</Label>
        <Select
          items={sessions.map((s) => ({ value: s.id, label: `${s.nama}${s.aktif ? "" : " (ditutup)"}` }))}
          value={sessionId}
          onValueChange={setSessionId}
          disabled={sessions.length === 0}
        >
          <SelectTrigger
            id="scan-session"
            aria-describedby="scan-session-help"
            className="w-full min-w-0 rounded-xl border-line bg-white px-3 data-[size=default]:h-11"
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
        <p id="scan-session-help" className="text-xs leading-relaxed text-ink-muted">
          {sessions.length ? "Pastikan sesi sesuai sebelum memindai QR peserta." : "Tambahkan sesi terlebih dahulu melalui Kelola Sesi Acara."}
        </p>
      </div>

      <VerificationVolume />

      <div className="space-y-2">
        <div id="qr-reader" className="min-h-60 w-full overflow-hidden rounded-xl border border-line bg-black" />
        {cameraError ? (
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm leading-relaxed text-red-700">{cameraError}</p>
        ) : (
          <p className="text-center text-xs leading-relaxed text-ink-muted">Posisikan QR di dalam bingkai kamera. Hasil scan akan muncul otomatis.</p>
        )}
      </div>

      {result && !isMobile && (
        <div
          role="status"
          aria-live="polite"
          className={cn(
            "break-words rounded-xl p-4 text-sm",
            result.status === "ok" && "bg-green-50 text-green-900 ring-1 ring-green-200",
            result.status === "already" && "bg-amber-50 text-amber-900 ring-1 ring-amber-200",
            result.status === "error" && "bg-red-50 text-red-900 ring-1 ring-red-200",
          )}
        >
          {result.status === "error" ? (
            <p className="font-semibold">❌ {result.message}</p>
          ) : (
            <>
              <p className="font-semibold">
                {result.status === "ok" ? "✅ Hadir tercatat" : "⚠️ Sudah tercatat sebelumnya"} — {sessionText(result)}
              </p>
              <p className="mt-1 text-base font-bold">{result.nama}</p>
              <p>{result.daerah}</p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
