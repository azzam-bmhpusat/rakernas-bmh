"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  DEFAULT_SCAN_VOLUME,
  QR_VERIFY_CHANNEL,
  QR_VERIFY_EVENT,
  QR_VERIFY_VOLUME_EVENT,
  clampVolume,
  isVerification,
  isVolumeUpdate,
  pushVerification,
  soundFor,
  type QrVerification,
} from "@/lib/qr-verification";
import { playScanSound, setScanSoundVolume, unlockScanSound } from "@/lib/scan-sound";

export type VerifyStatus = "connecting" | "live" | "reconnecting";

const VOLUME_KEY = "qr-verify-volume";
const PREVIEW_THROTTLE_MS = 400;

function readStoredVolume(): number {
  try {
    const raw = localStorage.getItem(VOLUME_KEY);
    return raw == null ? DEFAULT_SCAN_VOLUME : clampVolume(Number(raw));
  } catch {
    return DEFAULT_SCAN_VOLUME;
  }
}

/** Mendengarkan broadcast scan QR admin (Supabase Realtime) untuk layar verifikasi, plus bunyi & volume remote. */
export function useQrVerification(channelName = QR_VERIFY_CHANNEL) {
  const supabase = useMemo(() => createClient(), []);
  const [status, setStatus] = useState<VerifyStatus>("connecting");
  const [history, setHistory] = useState<QrVerification[]>([]);
  const [volume, setVolume] = useState(DEFAULT_SCAN_VOLUME);
  const [soundReady, setSoundReady] = useState(false);
  const seen = useRef(new Set<string>());
  const lastPreview = useRef(0);

  useEffect(() => {
    // Dibaca setelah mount agar render server & klien sama.
    const first = setTimeout(() => {
      const stored = readStoredVolume();
      setScanSoundVolume(stored);
      setVolume(stored);
    }, 0);

    const channel = supabase
      .channel(channelName)
      .on("broadcast", { event: QR_VERIFY_EVENT }, ({ payload }) => {
        if (!isVerification(payload) || seen.current.has(payload.id)) return;
        seen.current.add(payload.id);
        playScanSound(soundFor(payload.status));
        setHistory((prev) => pushVerification(prev, payload));
      })
      .on("broadcast", { event: QR_VERIFY_VOLUME_EVENT }, ({ payload }) => {
        if (!isVolumeUpdate(payload)) return;
        const next = clampVolume(payload.volume);
        setScanSoundVolume(next);
        setVolume(next);
        try {
          localStorage.setItem(VOLUME_KEY, String(next));
        } catch {}
        // Pratinjau singkat agar admin mendengar level barunya di lokasi.
        const now = Date.now();
        if (now - lastPreview.current >= PREVIEW_THROTTLE_MS) {
          lastPreview.current = now;
          playScanSound("success");
        }
      })
      .subscribe((s) => {
        if (s === "SUBSCRIBED") setStatus("live");
        else if (s === "CLOSED" || s === "CHANNEL_ERROR" || s === "TIMED_OUT") setStatus("reconnecting");
      });
    return () => {
      clearTimeout(first);
      void supabase.removeChannel(channel);
    };
  }, [supabase, channelName]);

  /** Harus dipanggil dari klik: browser menahan audio sampai ada interaksi user. */
  const enableSound = useCallback(async () => {
    const ok = await unlockScanSound();
    setSoundReady(ok);
    return ok;
  }, []);

  return { status, current: history[0] ?? null, history, volume, soundReady, enableSound };
}
