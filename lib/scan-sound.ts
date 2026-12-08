/**
 * Bunyi hasil scan untuk layar Verifikasi QR (Web Audio, tanpa file audio).
 * Nada diambil dari public/sound-preview.html: "Koin" (berhasil) dan "Dua Nada Turun" (gagal).
 * Browser memblokir audio sampai ada klik, jadi unlockScanSound() harus dipanggil dari gesture user.
 */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let volume = 0.6;

export function unlockScanSound(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return Promise.resolve(false);
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = volume;
    master.connect(ctx.destination);
  }
  if (ctx.state === "running") return Promise.resolve(true);
  return ctx.resume().then(() => ctx?.state === "running", () => false);
}

export function isScanSoundReady(): boolean {
  return ctx?.state === "running";
}

export function setScanSoundVolume(value: number) {
  volume = Math.min(1, Math.max(0, value));
  if (master) master.gain.value = volume;
}

/** Satu nada dengan envelope singkat; freq dalam Hz, start & dur dalam detik. */
function tone(c: AudioContext, out: GainNode, freq: number, start: number, dur: number, type: OscillatorType, peak: number) {
  const t0 = c.currentTime + start;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(peak * 0.25, t0 + dur * 0.7);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(out);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export type ScanSound = "success" | "already" | "fail";

export function playScanSound(kind: ScanSound) {
  if (!ctx || !master || ctx.state !== "running") return;
  if (kind === "success") {
    tone(ctx, master, 988, 0, 0.15, "square", 0.12);
    tone(ctx, master, 1319, 0.12, 2.88, "square", 0.12);
  } else if (kind === "already") {
    // Dua beep sedang yang sama: sah, tapi berbeda dari bunyi berhasil.
    tone(ctx, master, 660, 0, 0.18, "sine", 0.35);
    tone(ctx, master, 660, 0.25, 0.35, "sine", 0.35);
  } else {
    tone(ctx, master, 330, 0, 0.8, "triangle", 0.45);
    tone(ctx, master, 262, 0.7, 2.3, "triangle", 0.45);
  }
}
