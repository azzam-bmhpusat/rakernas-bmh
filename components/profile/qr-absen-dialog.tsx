"use client";

import { useEffect, useState, type ReactElement } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { History, RotateCcw } from "lucide-react";
import { cn } from "cn";
import { buttonVariants } from "@/components/ui/button";
import { ATTENDANCE_HISTORY_PATH } from "@/lib/attendance-history";
import { RoundedQr } from "@/components/admin/rounded-qr";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { createClient } from "@/lib/supabase/client";
import {
  PERSONAL_SCAN_EVENT,
  hariLabel,
  isPersonalScanResult,
  personalScanChannel,
  type PersonalScanResult,
} from "@/lib/qr-verification";

type LastAttendance = { sesi: string; hari: number | null };
type SessionRow = { nama: string | null; hari: number | null };

/** "Hari Kedua · Masuk Setelah Makan Malam" */
function sessionText(hari: number | null | undefined, sesi: string | undefined): string {
  return [hariLabel(hari), sesi].filter(Boolean).join(" · ");
}

/** Id profil di dalam QR pribadi `BMH:<UUID>.<SIG>`. */
function profileIdFromToken(token: string): string | null {
  const m = /^bmh:([0-9a-f-]{36})\./i.exec(token.trim());
  return m ? m[1].toLowerCase() : null;
}

/**
 * QR absensi pribadi dalam dialog: QR besar di atas latar putih agar mudah di-scan panitia.
 * Selama dialog terbuka, hasil scan panitia diterima lewat kanal Realtime pribadi lalu ditampilkan beranimasi.
 * @param trigger Elemen pemicu (tombol) yang membuka dialog.
 */
export function QrAbsenDialog({ token, trigger }: { token: string; trigger: ReactElement }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={trigger} />
      <DialogContent className="max-w-[min(92vw,380px)] gap-4 rounded-3xl p-5 sm:p-6">
        <DialogHeader className="items-center text-center">
          <DialogTitle className="font-heading text-xl font-bold text-primary">QR Code Absensi</DialogTitle>
          <DialogDescription>Tunjukkan QR ini kepada panitia untuk absen.</DialogDescription>
        </DialogHeader>
        {open && <QrAbsenBody token={token} />}
      </DialogContent>
    </Dialog>
  );
}

/** Isi dialog; hanya ter-mount saat terbuka sehingga langganan Realtime ikut berhenti saat ditutup. */
function QrAbsenBody({ token }: { token: string }) {
  const reduceMotion = useReducedMotion() ?? false;
  const [result, setResult] = useState<PersonalScanResult | null>(null);
  // Naik tiap hasil baru agar scan berulang dengan hasil sama tetap dianimasikan ulang.
  const [scanCount, setScanCount] = useState(0);
  const [last, setLast] = useState<LastAttendance | null>(null);

  useEffect(() => {
    const supabase = createClient();
    let active = true;

    const profileId = profileIdFromToken(token);
    if (profileId) {
      void supabase
        .from("attendances")
        .select("checked_in_at, sessions(nama, hari)")
        .eq("guest_id", profileId)
        .order("checked_in_at", { ascending: false })
        .limit(1)
        .maybeSingle()
        .then(({ data }) => {
          if (!active || !data) return;
          const raw = (data as { sessions: SessionRow | SessionRow[] | null }).sessions;
          const s = Array.isArray(raw) ? raw[0] : raw;
          if (s?.nama) setLast({ sesi: s.nama, hari: s.hari ?? null });
        });
    }

    const channel = supabase
      .channel(personalScanChannel(token))
      .on("broadcast", { event: PERSONAL_SCAN_EVENT }, ({ payload }) => {
        if (!isPersonalScanResult(payload)) return;
        setResult(payload);
        setScanCount((n) => n + 1);
        if (payload.status !== "error" && payload.sesi) setLast({ sesi: payload.sesi, hari: payload.hari ?? null });
        navigator.vibrate?.(payload.status === "ok" ? 120 : [80, 60, 80]);
      })
      .subscribe();

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [token]);

  return (
    <div className="space-y-3">
      <motion.div
        animate={result ? { scale: 0.9, opacity: 0.35 } : { scale: 1, opacity: 1 }}
        transition={{ duration: reduceMotion ? 0 : 0.3 }}
        className="mx-auto w-full max-w-[320px] rounded-2xl bg-white p-3 ring-1 ring-line"
      >
        <RoundedQr value={token} className="block w-full" />
      </motion.div>

      <div role="status" aria-live="polite" className="min-h-0">
        <AnimatePresence mode="wait" initial={false}>
          {result ? (
            <ResultCard key={scanCount} result={result} reduceMotion={reduceMotion} onReset={() => setResult(null)} />
          ) : last ? (
            <motion.p
              key="last"
              initial={reduceMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="rounded-xl bg-secondary px-3 py-2 text-center text-xs text-ink"
            >
              Terakhir absen: <strong className="font-semibold text-primary">{sessionText(last.hari, last.sesi)}</strong>
            </motion.p>
          ) : null}
        </AnimatePresence>
      </div>

      <Link
        href={ATTENDANCE_HISTORY_PATH}
        className={cn(buttonVariants({ variant: "outline" }), "h-11 w-full gap-2 rounded-xl")}
      >
        <History className="size-4" aria-hidden="true" />
        Lihat riwayat absensi
      </Link>
    </div>
  );
}

const TONE = {
  ok: { box: "bg-green-50 ring-green-200 text-green-900", icon: "bg-brand-green text-white", title: "Absen berhasil" },
  already: { box: "bg-amber-50 ring-amber-200 text-amber-900", icon: "bg-amber-500 text-white", title: "Sudah absen sebelumnya" },
  error: { box: "bg-red-50 ring-red-200 text-red-900", icon: "bg-red-600 text-white", title: "Absen gagal" },
} as const;

function ResultCard({
  result,
  reduceMotion,
  onReset,
}: {
  result: PersonalScanResult;
  reduceMotion: boolean;
  onReset: () => void;
}) {
  const tone = TONE[result.status];
  const where = sessionText(result.hari, result.sesi);
  const detail =
    result.status === "ok"
      ? `Anda sudah absen ${where}.`
      : result.status === "already"
        ? `Anda sudah tercatat di ${where}.`
        : result.message || "Silakan minta panitia memindai ulang.";

  // Berhasil: muncul membal; sudah absen: denyut; gagal: goyang.
  const enter = reduceMotion
    ? { opacity: 1 }
    : result.status === "error"
      ? { opacity: 1, y: 0, scale: 1, x: [0, -10, 10, -6, 6, 0] }
      : { opacity: 1, y: 0, scale: 1 };

  return (
    <motion.div
      initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.94 }}
      animate={enter}
      exit={{ opacity: 0, y: reduceMotion ? 0 : -8 }}
      transition={reduceMotion ? { duration: 0.15 } : { type: "spring", stiffness: 420, damping: 24, x: { type: "tween", duration: 0.45 } }}
      className={cn("flex items-start gap-3 rounded-2xl p-4 ring-1", tone.box)}
    >
      <motion.span
        initial={reduceMotion ? false : { scale: 0 }}
        animate={
          reduceMotion
            ? undefined
            : result.status === "already"
              ? { scale: [0, 1.15, 1, 1.1, 1] }
              : { scale: [0, 1.2, 1] }
        }
        transition={{ duration: 0.6, delay: 0.05 }}
        className={cn("flex size-10 shrink-0 items-center justify-center rounded-full", tone.icon)}
        aria-hidden="true"
      >
        <StatusIcon status={result.status} reduceMotion={reduceMotion} />
      </motion.span>
      <div className="min-w-0 flex-1">
        <p className="font-heading text-base font-bold">{tone.title}</p>
        <p className="mt-0.5 text-sm leading-snug wrap-anywhere">{detail}</p>
        <button
          type="button"
          onClick={onReset}
          className="mt-2 inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg px-1 text-xs font-semibold underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
        >
          <RotateCcw className="size-3.5" aria-hidden="true" />
          Tampilkan QR lagi
        </button>
      </div>
    </motion.div>
  );
}

/** Ikon digambar dengan animasi garis (pathLength). */
function StatusIcon({ status, reduceMotion }: { status: PersonalScanResult["status"]; reduceMotion: boolean }) {
  const paths =
    status === "ok" ? ["M5 12.5l4.5 4.5L19 7.5"] : status === "already" ? ["M12 7v6", "M12 17h.01"] : ["M7 7l10 10", "M17 7L7 17"];
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
      {paths.map((d, i) => (
        <motion.path
          key={d}
          d={d}
          initial={reduceMotion ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.35, delay: 0.2 + i * 0.15, ease: "easeOut" }}
        />
      ))}
    </svg>
  );
}
