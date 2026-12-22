/**
 * Hanya untuk daftar yang sudah diverifikasi admin. Tanpa --apply hanya memeriksa.
 * npm run migrate:rakerwil -- path/terverifikasi.json [--apply]
 * Format JSON: [{ "id": "<uuid>", "tenantId": "<uuid>", "authUpdatedAt": "<auth.updated_at>", "verifiedOldDefault": true }]
 * Jangan simpan daftar akun di repositori.
 */
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { migrateVerifiedRegionalAccount } from "../lib/participant-account";

const manifest = z.array(z.strictObject({
  id: z.uuid(),
  tenantId: z.uuid(),
  authUpdatedAt: z.iso.datetime({ offset: true }),
  verifiedOldDefault: z.literal(true),
}));

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true, options: { apply: { type: "boolean", default: false } },
  });
  if (positionals.length !== 1) throw new Error("Sertakan satu berkas JSON hasil verifikasi admin.");
  const entries = manifest.parse(JSON.parse(readFileSync(positionals[0], "utf8")));
  if (new Set(entries.map((entry) => entry.id)).size !== entries.length) {
    throw new Error("Daftar berisi ID ganda.");
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Konfigurasi Supabase belum lengkap.");
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const counts = { skipped: 0, eligible: 0, updated: 0, failed: 0 };
  for (const entry of entries) {
    try {
      counts[await migrateVerifiedRegionalAccount(db, entry, values.apply)]++;
    } catch {
      counts.failed++;
    }
  }
  console.log(values.apply ? "Hasil pembaruan" : "Simulasi tanpa perubahan", counts);
  if (counts.failed) process.exitCode = 1;
}

main().catch(() => {
  console.error("Migrasi dibatalkan. Periksa parameter, format daftar terverifikasi, dan konfigurasi Supabase.");
  process.exitCode = 1;
});
