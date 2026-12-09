import { redirect } from "next/navigation";
import { connection } from "next/server";
import { checkMemberAccess } from "@/lib/auth/member-access";

/**
 * Batasi konten untuk admin, direksi & pengurus, pengawas & pembina, tamu undangan, pengisi acara, dan peserta
 * (tanpa syarat kelengkapan profil). Belum login -> /login.
 * Aturannya ada di checkMemberAccess agar server action memakai aturan yang sama.
 */
export async function ProfileGate({ path, children }: { path: string; children?: React.ReactNode }) {
  await connection();
  const { status } = await checkMemberAccess();
  if (status === "login") redirect(`/login?next=${encodeURIComponent(path)}`);
  // Role `user` (akun Google baru) belum peserta: arahkan untuk mengajukan diri.
  if (status === "not_participant") redirect("/khusus-peserta");
  return <>{children}</>;
}
