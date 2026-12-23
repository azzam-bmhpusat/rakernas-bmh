"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import * as adminAuth from "@/lib/auth/admin";
import { sanitizeTenantNextPath } from "@/lib/tenant-access";
import { ADMIN_TENANT_COOKIE, MEMBER_TENANT_COOKIE } from "@/lib/tenant";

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
  let isAdmin = false;
  let isSuperAdmin = false;
  let tenantSlug: string | null = null;
  let allowedTenantSlugs: string[] = [];
  let user: unknown = null;

  if (typeof adminAuth.checkAdminScope === "function") {
    const scope = await adminAuth.checkAdminScope(supabase);
    user = scope.user;
    isAdmin = scope.isAdmin;
    isSuperAdmin = scope.isSuperAdmin;
    tenantSlug = scope.tenantSlug;
    allowedTenantSlugs = scope.allowedTenantSlugs ?? (tenantSlug ? [tenantSlug] : []);
  }

  if (!user && !isAdmin && tenantSlug === null) {
    const check = await adminAuth.checkAdmin(supabase);
    user = check.user;
    isAdmin = check.isAdmin;
  }

  const cookieStore = await cookies();
  cookieStore.delete(MEMBER_TENANT_COOKIE);

  const authScope = { user, isSuperAdmin, tenantSlug, allowedTenantSlugs };
  if (!isAdmin) return { success: true, next: sanitizeTenantNextPath(requestedNext, authScope, "/profile") };

  // Bersihkan pilihan daerah dari sesi admin sebelumnya.
  cookieStore.delete(ADMIN_TENANT_COOKIE);
  return { success: true, next: sanitizeTenantNextPath(requestedNext, authScope, "/dashboard") };
}

/** Keluar dari sesi lalu kembali ke halaman login. */
export async function logoutUser(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const cookieStore = await cookies();
  cookieStore.delete(MEMBER_TENANT_COOKIE);
  cookieStore.delete(ADMIN_TENANT_COOKIE);
  redirect("/login");
}
