import "server-only";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createUserQrToken } from "@/lib/absen-token";

/** Token QR absensi untuk setiap akun yang login (semua role); null bila belum login. */
export async function getMyQrToken(): Promise<string | null> {
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  return createUserQrToken(data.user.id);
}
