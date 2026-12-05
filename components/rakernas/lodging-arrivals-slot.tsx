import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ArrivalsLink } from "@/components/profile/profile-layout";

/** Server component: tombol kedatangan peserta hanya untuk pengguna yang sudah login. */
export async function LodgingArrivalsSlot() {
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user ? <ArrivalsLink /> : null;
}
