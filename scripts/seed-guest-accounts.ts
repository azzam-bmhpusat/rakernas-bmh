/**
 * Script: buat akun Tamu Undangan & Pengisi Acara.
 * Kata sandi HANYA dari env PARTICIPANT_DEFAULT_PASSWORD di .env.local (gitignored) — tidak ada fallback.
 *
 * Penggunaan:
 *   npm run seed:guests            # DRY-RUN: tampilkan akun yang akan dibuat
 *   npm run seed:guests -- --apply # buat akun di Supabase Auth + profiles
 */

import { createClient } from "@supabase/supabase-js";
import * as fs from "fs";
import * as path from "path";
import { createParticipantAccount } from "../lib/participant-account";
import type { UserRole } from "../lib/user-schema";

const envPath = path.resolve(__dirname, "..", ".env.local");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf-8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    if (!process.env[key]) process.env[key] = trimmed.slice(eq + 1).trim();
  }
}

type Guest = { nama: string; jabatan: string; email: string; role: UserRole };

const tamu = (jabatan: string, email: string): Guest => ({ nama: jabatan, jabatan, email, role: "tamu_undangan" });
const pengisi = (nama: string, email: string): Guest => ({ nama, jabatan: "Pengisi Acara", email, role: "pengisi_acara" });

export const GUESTS: Guest[] = [
  tamu("Ketua DPW DKI", "ketuadpwdki@gmail.com"),
  tamu("Ketua PP Mushida", "ketuappmushida@gmail.com"),
  tamu("Ketua IMS", "ketuaims@gmail.com"),
  tamu("Ketua Pos Dai", "ketuaposdai@gmail.com"),
  tamu("Ketua PP SAR", "ketuappsar@gmail.com"),
  tamu("Ketua PP GMH", "ketuappgmh@gmail.com"),
  tamu("Ketua Pemuda Hidayatullah", "ketuapemudahidayatullah@gmail.com"),
  tamu("Ketua BW", "ketuabw@gmail.com"),
  pengisi("KH. Nasfi Arsyad, Lc.", "nasfiarsyad@gmail.com"),
  pengisi("KH. Dr. Nashirul Haq, Lc, MA.", "nashirulhaq@gmail.com"),
  pengisi("Mazz Reza Pranata", "mazzreza@gmail.com"),
];

const APPLY = process.argv.includes("--apply");

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const password = process.env.PARTICIPANT_DEFAULT_PASSWORD;
  if (!url || !key || !password) {
    console.error("❌ NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY / PARTICIPANT_DEFAULT_PASSWORD belum ada di .env.local");
    process.exit(1);
  }
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  const { data: existing, error } = await db.from("profiles").select("email").in("email", GUESTS.map((g) => g.email));
  if (error) throw error;
  const taken = new Set((existing ?? []).map((r) => r.email?.toLowerCase()));

  let failed = 0;
  for (const g of GUESTS) {
    if (taken.has(g.email)) {
      console.log(`↷ lewati (sudah ada): ${g.email}`);
      continue;
    }
    if (!APPLY) {
      console.log(`• akan dibuat: ${g.email} [${g.role}] ${g.nama}`);
      continue;
    }
    const res = await createParticipantAccount(db, {
      fields: { nama: g.nama, perwakilan_daerah: "-", jabatan: g.jabatan },
      password,
      email: g.email,
      role: g.role,
    });
    if (res.ok && res.email === g.email) console.log(`✅ ${g.email} [${g.role}]`);
    else {
      failed += 1;
      console.log(`❌ ${g.email}: ${res.ok ? `email jadi ${res.email}` : res.error}`);
    }
  }
  if (!APPLY) console.log("DRY-RUN: tidak ada yang diubah. Jalankan dengan --apply.");
  if (failed) process.exitCode = 1;
}

main().catch((err) => {
  console.error("❌", err);
  process.exit(1);
});
