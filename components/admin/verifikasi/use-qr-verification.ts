"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  QR_VERIFY_CHANNEL,
  QR_VERIFY_EVENT,
  isVerification,
  pushVerification,
  type QrVerification,
} from "@/lib/qr-verification";

export type VerifyStatus = "connecting" | "live" | "reconnecting";

/** Mendengarkan broadcast scan QR admin (Supabase Realtime) untuk layar verifikasi. */
export function useQrVerification() {
  const supabase = useMemo(() => createClient(), []);
  const [status, setStatus] = useState<VerifyStatus>("connecting");
  const [history, setHistory] = useState<QrVerification[]>([]);

  useEffect(() => {
    const channel = supabase
      .channel(QR_VERIFY_CHANNEL)
      .on("broadcast", { event: QR_VERIFY_EVENT }, ({ payload }) => {
        if (isVerification(payload)) setHistory((prev) => pushVerification(prev, payload));
      })
      .subscribe((s) => {
        if (s === "SUBSCRIBED") setStatus("live");
        else if (s === "CLOSED" || s === "CHANNEL_ERROR" || s === "TIMED_OUT") setStatus("reconnecting");
      });
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [supabase]);

  return { status, current: history[0] ?? null, history };
}
