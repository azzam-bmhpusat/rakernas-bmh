import "server-only";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

/**
 * Pengaman alur absen:
 * - Token QR berputar: QR di layar lokasi berganti tiap QR_WINDOW_MS, link yang dibagikan cepat kedaluwarsa.
 * - Tiket scan: cookie httpOnly sekali pakai yang didapat setelah scan QR valid (mengikat tenantSlug).
 * - ID perangkat: cookie acak per HP, disimpan di DB dalam bentuk hash agar tidak bisa disalahgunakan.
 */

export const QR_WINDOW_MS = 30_000;
export const TICKET_TTL_MS = 5 * 60_000;
export const DEVICE_TTL_SECONDS = 60 * 60 * 24 * 30;

export const TICKET_COOKIE = "absen_ticket";
export const DEVICE_COOKIE = "absen_device";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function getSecret(): string {
  const secret = process.env.ABSEN_TOKEN_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("ABSEN_TOKEN_SECRET belum diatur (minimal 16 karakter)");
  }
  return secret;
}

export function sign(purpose: string, payload: string): string {
  return createHmac("sha256", getSecret()).update(`${purpose}:${payload}`).digest("base64url");
}

export function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

// ---------- Token QR berputar ----------

export function currentQrWindow(now = Date.now()): number {
  return Math.floor(now / QR_WINDOW_MS);
}

export function createQrToken(
  tenantSlugOrNow: string | number = "pusat",
  maybeNow?: number
): { token: string; expiresAt: number; tenantSlug: string } {
  const tenantSlug = typeof tenantSlugOrNow === "string" ? tenantSlugOrNow.trim().toLowerCase() || "pusat" : "pusat";
  const now = typeof tenantSlugOrNow === "number" ? tenantSlugOrNow : (maybeNow ?? Date.now());
  const window = currentQrWindow(now);
  const expiresAt = (window + 2) * QR_WINDOW_MS;
  if (tenantSlug === "pusat") {
    return {
      token: `${window}.${sign("qr", String(window))}`,
      expiresAt,
      tenantSlug,
    };
  }
  return {
    token: `${window}.${tenantSlug}.${sign("qr", `${window}.${tenantSlug}`)}`,
    expiresAt,
    tenantSlug,
  };
}

/**
 * Memverifikasi token QR dan mengembalikan `tenantSlug` ("pusat" atau slug daerah), atau `null` bila tidak valid.
 * Menerima format 2 bagian (`<window>.<sig>` -> "pusat") dan 3 bagian (`<window>.<slug>.<sig>`).
 */
export function verifyQrTokenTenant(token: string | null | undefined, now = Date.now()): string | null {
  if (!token) return null;
  const parts = token.split(".");
  const current = currentQrWindow(now);

  if (parts.length === 2) {
    const [windowStr, sig] = parts;
    if (!windowStr || !sig || !/^\d+$/.test(windowStr)) return null;
    const window = Number(windowStr);
    if (window !== current && window !== current - 1) return null;
    return safeEqual(sig, sign("qr", windowStr)) ? "pusat" : null;
  }

  if (parts.length === 3) {
    const [windowStr, tenantSlug, sig] = parts;
    if (!windowStr || !tenantSlug || !sig || !/^\d+$/.test(windowStr) || !SLUG_RE.test(tenantSlug)) return null;
    const window = Number(windowStr);
    if (window !== current && window !== current - 1) return null;
    return safeEqual(sig, sign("qr", `${windowStr}.${tenantSlug}`)) ? tenantSlug : null;
  }

  return null;
}

/** Menerima token window sekarang dan satu window sebelumnya (masa berlaku 30–60 detik). */
export function verifyQrToken(token: string | null | undefined, now = Date.now()): boolean {
  return verifyQrTokenTenant(token, now) !== null;
}

// ---------- Tiket scan sekali pakai ----------

export interface ScanTicket {
  nonce: string;
  expiresAt: number;
  tenantSlug: string;
}

export function createTicket(
  tenantSlugOrNow: string | number = "pusat",
  maybeNow?: number
): { value: string; ticket: ScanTicket } {
  const tenantSlug = typeof tenantSlugOrNow === "string" ? tenantSlugOrNow.trim().toLowerCase() || "pusat" : "pusat";
  const now = typeof tenantSlugOrNow === "number" ? tenantSlugOrNow : (maybeNow ?? Date.now());
  const nonce = randomUUID();
  const expiresAt = now + TICKET_TTL_MS;
  if (tenantSlug === "pusat") {
    const payload = `${nonce}.${expiresAt}`;
    return {
      value: `${payload}.${sign("ticket", payload)}`,
      ticket: { nonce, expiresAt, tenantSlug },
    };
  }
  const payload = `${nonce}.${expiresAt}.${tenantSlug}`;
  return {
    value: `${payload}.${sign("ticket", payload)}`,
    ticket: { nonce, expiresAt, tenantSlug },
  };
}

export function verifyTicket(value: string | null | undefined, now = Date.now()): ScanTicket | null {
  if (!value) return null;
  const parts = value.split(".");

  if (parts.length === 3) {
    const [nonce, expStr, sig] = parts;
    if (!nonce || !expStr || !sig) return null;
    if (!UUID_RE.test(nonce) || !/^\d+$/.test(expStr)) return null;
    if (!safeEqual(sig, sign("ticket", `${nonce}.${expStr}`))) return null;
    const expiresAt = Number(expStr);
    if (now > expiresAt) return null;
    return { nonce, expiresAt, tenantSlug: "pusat" };
  }

  if (parts.length === 4) {
    const [nonce, expStr, tenantSlug, sig] = parts;
    if (!nonce || !expStr || !tenantSlug || !sig) return null;
    if (!UUID_RE.test(nonce) || !/^\d+$/.test(expStr) || !SLUG_RE.test(tenantSlug)) return null;
    if (!safeEqual(sig, sign("ticket", `${nonce}.${expStr}.${tenantSlug}`))) return null;
    const expiresAt = Number(expStr);
    if (now > expiresAt) return null;
    return { nonce, expiresAt, tenantSlug };
  }

  return null;
}

// ---------- ID perangkat ----------

export function createDeviceId(): string {
  return randomUUID();
}

export function isValidDeviceId(value: string | null | undefined): value is string {
  return !!value && UUID_RE.test(value);
}

/** Hash ID perangkat sebelum disimpan (tabel attendances bisa dibaca publik). */
export function hashDeviceId(deviceId: string): string {
  return sign("device", deviceId);
}

export function cookieBaseOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
  };
}

// ---------- QR pribadi per user (di-scan admin) ----------

/** Tanda tangan QR pribadi: HMAC 128-bit dalam hex huruf besar (masuk set alfanumerik QR). */
function userQrSignature(profileId: string): string {
  return createHmac("sha256", getSecret())
    .update(`user-qr:${profileId}`)
    .digest("hex")
    .slice(0, 32)
    .toUpperCase();
}

/**
 * QR pribadi permanen: diturunkan dari id profil, jadi setiap user langsung punya tanpa disimpan.
 * Seluruh karakter huruf besar/angka/":"/"."/"-" agar QR memakai mode alfanumerik
 * (versi 4, 33×33 modul pada ECC M) — jauh lebih renggang dan mudah di-scan kamera.
 */
export function createUserQrToken(profileId: string): string {
  const id = profileId.toLowerCase();
  return `BMH:${id.toUpperCase()}.${userQrSignature(id)}`;
}

export function verifyUserQrToken(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const value = raw.trim();

  // Format baru: BMH:<UUID>.<HEX32> (tidak peka huruf besar/kecil)
  const short = /^bmh:([0-9a-f-]{36})\.([0-9a-f]{32})$/i.exec(value);
  if (short) {
    const id = short[1].toLowerCase();
    if (!UUID_RE.test(id)) return null;
    return safeEqual(short[2].toUpperCase(), userQrSignature(id)) ? id : null;
  }

  // Format lama: bmh:<uuid>.<base64url> — tetap diterima agar QR yang sudah tersimpan masih valid.
  const legacy = /^bmh:([0-9a-f-]{36})\.([A-Za-z0-9_-]+)$/.exec(value);
  if (!legacy || !UUID_RE.test(legacy[1])) return null;
  return safeEqual(legacy[2], sign("user-qr", legacy[1])) ? legacy[1] : null;
}
