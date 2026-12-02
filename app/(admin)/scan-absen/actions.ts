"use server";

import { randomUUID } from "node:crypto";
import { after } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkAdmin } from "@/lib/auth/admin";
import { verifyUserQrToken } from "@/lib/absen-token";
import { avatarPublicUrl } from "@/lib/avatar";
import {
  QR_VERIFY_CHANNEL,
  QR_VERIFY_EVENT,
  QR_VERIFY_VOLUME_EVENT,
  clampVolume,
  toVerification,
  type ScanIdentity,
} from "@/lib/qr-verification";

export type ScanResult =
  | { status: "ok"; nama: string; daerah: string; sesi: string }
  | { status: "already"; nama: string; daerah: string; sesi: string }
  | { status: "error"; message: string };

/** Admin men-scan QR pribadi user lalu mencatat kehadirannya di sesi terpilih. */
export async function recordScan(token: string, sessionId: number): Promise<ScanResult> {
  const { isAdmin } = await checkAdmin(await createClient());
  if (!isAdmin) return { status: "error", message: "Hanya admin yang dapat mencatat absensi." };

  const { result, identity } = await scan(token, sessionId);
  // Layar Verifikasi QR Code menerima setiap scan admin; dikirim setelah respons agar scanner tidak tertunda.
  const payload = toVerification(result, identity, new Date(), randomUUID());
  after(() => broadcast(QR_VERIFY_EVENT, payload));
  return result;
}

/** Admin mengatur volume bunyi layar Verifikasi QR (videotron) dari halaman scan. */
export async function setVerificationVolume(volume: number): Promise<{ ok: boolean; volume: number }> {
  const { isAdmin } = await checkAdmin(await createClient());
  const value = clampVolume(volume);
  if (!isAdmin) return { ok: false, volume: value };
  return { ok: await broadcast(QR_VERIFY_VOLUME_EVENT, { volume: value }), volume: value };
}

async function scan(token: string, sessionId: number): Promise<{ result: ScanResult; identity: ScanIdentity | null }> {
  const fail = (message: string) => ({ result: { status: "error" as const, message }, identity: null });

  const profileId = verifyUserQrToken(token);
  if (!profileId) return fail("QR tidak valid atau bukan QR absensi BMH.");
  if (!Number.isInteger(sessionId)) return fail("Pilih sesi terlebih dahulu.");

  const db = createAdminClient();
  const [profileRes, sessionRes] = await Promise.all([
    db
      .from("profiles")
      .select("id, nama, nama_google, email, perwakilan_daerah, jabatan, kategori, avatar_url")
      .eq("id", profileId)
      .maybeSingle(),
    db.from("sessions").select("id, nama, is_active").eq("id", sessionId).maybeSingle(),
  ]);

  // Error query (mis. kolom hilang) jangan sampai terbaca sebagai "tidak ditemukan".
  if (profileRes.error || sessionRes.error) {
    console.error("Scan absen: gagal membaca data:", profileRes.error ?? sessionRes.error);
    return fail("Gagal membaca data. Coba lagi.");
  }
  const profile = profileRes.data;
  const session = sessionRes.data;

  if (!profile) return fail("User untuk QR ini tidak ditemukan.");
  if (!session) return fail("Sesi tidak ditemukan.");
  if (!session.is_active) return fail(`Sesi ${session.nama} sedang ditutup.`);

  const nama = profile.nama?.trim() || profile.nama_google?.trim() || profile.email || "Tanpa nama";
  const daerah = profile.perwakilan_daerah?.trim() || "-";
  const info = { nama, daerah, sesi: session.nama as string };
  const identity: ScanIdentity = {
    jabatan: profile.jabatan,
    kategori: profile.kategori,
    avatarUrl: avatarPublicUrl(profile.avatar_url),
  };

  const { error } = await db.from("attendances").insert({
    session_id: sessionId,
    guest_id: profile.id,
    nama,
    perwakilan_daerah: daerah,
    jabatan: profile.jabatan ?? null,
    kategori: profile.kategori ?? "daerah",
    is_walk_in: false,
  });

  if (error) {
    if (error.code === "23505") return { result: { status: "already", ...info }, identity };
    return fail("Gagal menyimpan absensi. Coba lagi.");
  }
  return { result: { status: "ok", ...info }, identity };
}

/** Broadcast lewat REST; kegagalan tidak boleh memengaruhi absensi. */
async function broadcast(event: string, payload: object): Promise<boolean> {
  try {
    const channel = createAdminClient().channel(QR_VERIFY_CHANNEL);
    const res = await channel.httpSend(event, payload);
    if (!res.success) console.error(`Broadcast verifikasi QR (${event}) gagal:`, res.status, res.error);
    return res.success;
  } catch (err) {
    console.error(`Broadcast verifikasi QR (${event}) gagal:`, err);
    return false;
  }
}
