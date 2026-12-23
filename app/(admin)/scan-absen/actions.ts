"use server";

import { randomUUID } from "node:crypto";
import { after } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { assertTenantAccess, getAdminContext, type AdminContext } from "@/lib/auth/admin-context";
import { createUserQrToken, verifyUserQrToken } from "@/lib/absen-token";
import { avatarPublicUrl } from "@/lib/avatar";
import {
  PERSONAL_SCAN_EVENT,
  QR_VERIFY_EVENT,
  QR_VERIFY_VOLUME_EVENT,
  clampVolume,
  personalScanChannel,
  qrVerifyChannel,
  toVerification,
  type PersonalScanResult,
  type ScanIdentity,
} from "@/lib/qr-verification";

export type ScanResult =
  | { status: "ok"; nama: string; daerah: string; sesi: string; hari: number | null }
  | { status: "already"; nama: string; daerah: string; sesi: string; hari: number | null }
  | { status: "error"; message: string };

/** Admin men-scan QR pribadi user lalu mencatat kehadirannya di sesi terpilih (terisolasi per wilayah). */
export async function recordScan(token: string, sessionId: number): Promise<ScanResult> {
  const ctx = await getAdminContext();
  if (!ctx) return { status: "error", message: "Hanya admin yang dapat mencatat absensi." };

  const activeTenant = ctx.activeTenant ?? ctx.ownTenant;
  const { result, identity, profileId } = await scan(token, sessionId, ctx);
  const payload = toVerification(result, identity, new Date(), randomUUID());
  const channel = qrVerifyChannel(activeTenant.slug);

  after(async () => {
    await Promise.all([
      broadcast(channel, QR_VERIFY_EVENT, payload),
      profileId ? broadcast(personalScanChannel(createUserQrToken(profileId)), PERSONAL_SCAN_EVENT, toPersonal(result)) : null,
    ]);
  });
  return result;
}

/** Admin mengatur volume bunyi layar Verifikasi QR (videotron) dari halaman scan. */
export async function setVerificationVolume(volume: number): Promise<{ ok: boolean; volume: number }> {
  const ctx = await getAdminContext();
  const value = clampVolume(volume);
  if (!ctx) return { ok: false, volume: value };
  const activeTenant = ctx.activeTenant ?? ctx.ownTenant;
  return {
    ok: await broadcast(qrVerifyChannel(activeTenant.slug), QR_VERIFY_VOLUME_EVENT, { volume: value }),
    volume: value,
  };
}

function toPersonal(result: ScanResult): PersonalScanResult {
  if (result.status === "error") return { status: "error", message: result.message };
  return { status: result.status, sesi: result.sesi, hari: result.hari };
}

type ScanOutcome = { result: ScanResult; identity: ScanIdentity | null; profileId: string | null };

async function scan(token: string, sessionId: number, ctx: AdminContext): Promise<ScanOutcome> {
  const profileId = verifyUserQrToken(token);
  const fail = (message: string): ScanOutcome => ({ result: { status: "error", message }, identity: null, profileId });

  if (!profileId) return fail("QR tidak valid atau bukan QR absensi BMH.");
  if (!Number.isInteger(sessionId)) return fail("Pilih sesi terlebih dahulu.");

  const db = createAdminClient();
  const [profileRes, sessionRes] = await Promise.all([
    db
      .from("profiles")
      .select("id, tenant_id, nama, nama_google, email, perwakilan_daerah, jabatan, kategori, avatar_url, tenants!profiles_tenant_id_fkey(nama)")
      .eq("id", profileId)
      .maybeSingle(),
    db.from("sessions").select("id, tenant_id, nama, hari, is_active").eq("id", sessionId).maybeSingle(),
  ]);

  if (profileRes.error || sessionRes.error) {
    console.error("Scan absen: gagal membaca data:", profileRes.error ?? sessionRes.error);
    return fail("Gagal membaca data. Coba lagi.");
  }
  const profile = profileRes.data;
  const session = sessionRes.data;

  if (!profile) return fail("User untuk QR ini tidak ditemukan.");
  if (!session) return fail("Sesi tidak ditemukan.");

  const activeTenant = ctx.activeTenant ?? ctx.ownTenant;
  if (!assertTenantAccess(ctx, session.tenant_id as string) || session.tenant_id !== activeTenant.id) {
    return fail("Sesi ini bukan milik wilayah yang sedang Anda kelola.");
  }

  let hasMembershipInSession = profile.tenant_id === session.tenant_id;
  if (!hasMembershipInSession) {
    try {
      const utmTable = db.from("user_tenant_memberships");
      if (typeof utmTable?.select === "function") {
        const { data: membershipRow } = await utmTable
          .select("role")
          .eq("user_id", profileId)
          .eq("tenant_id", session.tenant_id as string)
          .maybeSingle();
        hasMembershipInSession = Boolean(membershipRow);
      }
    } catch {
      // Fallback ke cek profile.tenant_id saja.
    }
  }

  if (!hasMembershipInSession) {
    const rawOrigin = (profile as { tenants?: { nama?: string } | { nama?: string }[] | null }).tenants;
    const originName = (Array.isArray(rawOrigin) ? rawOrigin[0]?.nama : rawOrigin?.nama) ?? "wilayah lain";
    return fail(`Peserta ini terdaftar di ${originName}, bukan di ${activeTenant.nama}.`);
  }

  if (!session.is_active) return fail(`Sesi ${session.nama} sedang ditutup.`);

  const nama = profile.nama?.trim() || profile.nama_google?.trim() || profile.email || "Tanpa nama";
  const daerah = profile.perwakilan_daerah?.trim() || "-";
  const info = { nama, daerah, sesi: session.nama as string, hari: (session.hari as number | null) ?? null };
  const identity: ScanIdentity = {
    jabatan: profile.jabatan,
    kategori: profile.kategori,
    avatarUrl: avatarPublicUrl(profile.avatar_url),
  };

  const { error } = await db.from("attendances").insert({
    tenant_id: session.tenant_id as string,
    session_id: sessionId,
    guest_id: profile.id,
    nama,
    perwakilan_daerah: daerah,
    jabatan: profile.jabatan ?? null,
    kategori: profile.kategori ?? (activeTenant.isPusat ? "daerah" : "peserta"),
    is_walk_in: false,
  });

  if (error) {
    if (error.code === "23505") return { result: { status: "already", ...info }, identity, profileId };
    return fail("Gagal menyimpan absensi. Coba lagi.");
  }
  return { result: { status: "ok", ...info }, identity, profileId };
}

/** Broadcast lewat REST; kegagalan tidak boleh memengaruhi absensi. */
async function broadcast(topic: string, event: string, payload: object): Promise<boolean> {
  try {
    const channel = createAdminClient().channel(topic);
    const res = await channel.httpSend(event, payload);
    if (!res.success) console.error(`Broadcast ${topic} (${event}) gagal:`, res.status, res.error);
    return res.success;
  } catch (err) {
    console.error(`Broadcast ${topic} (${event}) gagal:`, err);
    return false;
  }
}
