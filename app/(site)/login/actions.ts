"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { checkAdmin } from "@/lib/auth/admin";
import { safeNextPath } from "@/lib/profile-contact";
import { ADMIN_TENANT_COOKIE } from "@/lib/tenant";

export interface LoginResult {
  success: boolean;
  error?: string;
  next?: string;
}

/** Satu-satunya pintu login (peserta dan admin) dengan email + kata sandi. Admin tanpa ?next= masuk ke /dashboard. */
export async function loginUser(_prev: LoginResult | null, formData: FormData): Promise<LoginResult> {
  const email = formData.get("email")?.toString().trim();
  const password = formData.get("password")?.toString();
  if (!email || !password) {
    return { success: false, error: "Email dan kata sandi wajib diisi." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    return { success: false, error: "Email atau kata sandi tidak sesuai. Silakan periksa kembali." };
  }

  const requestedNext = formData.get("next")?.toString();
  const { isAdmin } = await checkAdmin(supabase);
  if (!isAdmin) return { success: true, next: safeNextPath(requestedNext) };

  // Bersihkan pilihan daerah dari sesi admin sebelumnya.
  (await cookies()).delete(ADMIN_TENANT_COOKIE);
  return { success: true, next: safeNextPath(requestedNext, "/dashboard") };
}

/** Keluar dari sesi lalu kembali ke halaman login. */
export async function logoutUser(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
