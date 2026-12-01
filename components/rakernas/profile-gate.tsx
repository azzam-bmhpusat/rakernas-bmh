import { redirect } from "next/navigation";
import { connection } from "next/server";
import { checkMemberAccess } from "@/lib/auth/member-access";
import { CompleteProfileDialog } from "@/components/rakernas/complete-profile-dialog";

/**
 * Batasi konten untuk admin, direksi & pengurus, pengawas & pembina, tamu undangan, pengisi acara, dan peserta yang profilnya sudah lengkap.
 * Belum login -> /login;
 * profil belum lengkap -> dialog lengkapi profil (children tidak dirender).
 * Aturannya ada di checkMemberAccess agar server action memakai aturan yang sama.
 */
export async function ProfileGate({ path, children }: { path: string; children?: React.ReactNode }) {
  await connection();
  const { status } = await checkMemberAccess();
  if (status === "login") redirect(`/login?next=${encodeURIComponent(path)}`);
  // Role `user` (akun Google baru) belum peserta: arahkan untuk mengajukan diri.
  if (status === "not_participant") redirect("/khusus-peserta");
  if (status === "incomplete") return <CompleteProfileDialog />;
  return <>{children}</>;
}
