import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { avatarPublicUrl } from "@/lib/avatar";
import { getAdminContext } from "@/lib/auth/admin-context";
import {
  SidebarProvider,
  SidebarInset,
} from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/admin/app-sidebar";
import { AdminHeader } from "@/components/admin/admin-header";
import { AdminSmoothScroll } from "@/components/motion/admin-motion";

export const instant = false;

export const metadata: Metadata = {
  title: "Admin Panel Kehadiran BMH",
  description: "Panel administrasi, rekap data kehadiran, manajemen tamu, dan dashboard visual BMH",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();
  const ctx = await getAdminContext({ allowAllScope: true });
  if (!ctx) redirect("/login");

  const db = createAdminClient();
  let attQuery = db.from("attendances").select("id", { count: "exact", head: true });
  let sessQuery = db
    .from("sessions")
    .select("id, nama, is_active")
    .order("hari", { ascending: true })
    .order("id", { ascending: true });

  if (ctx.activeTenantId) {
    attQuery = attQuery.eq("tenant_id", ctx.activeTenantId);
    sessQuery = sessQuery.eq("tenant_id", ctx.activeTenantId);
  }

  const [attendancesRes, sessionsRes, profileRes] = await Promise.all([
    attQuery,
    sessQuery,
    db.from("profiles").select("nama, avatar_url").eq("id", ctx.user.id).maybeSingle(),
  ]);
  const adminAvatarUrl = avatarPublicUrl(profileRes.data?.avatar_url);
  const adminName = profileRes.data?.nama?.trim() || ctx.user.email || "Admin";

  const attendancesCount = attendancesRes.count ?? 0;
  const activeSessionsCount = (sessionsRes.data || []).filter(
    (s) => s.is_active !== false
  ).length;

  return (
    <AdminSmoothScroll>
    <SidebarProvider
      style={{ "--sidebar-width": "17.25rem" } as React.CSSProperties}
      className="bg-surface"
    >
      <AppSidebar
        attendancesCount={attendancesCount}
        activeSessionsCount={activeSessionsCount}
        sessions={(sessionsRes.data || []).map((s) => ({
          id: s.id as number,
          nama: (s.nama as string | null) ?? `Sesi ${s.id}`,
        }))}
        isSuperAdmin={ctx.isSuperAdmin}
        activeTenantSlug={ctx.activeTenant?.slug ?? null}
        activeTenantName={ctx.activeTenant?.nama ?? null}
        isAllScope={ctx.isAllScope}
      />
      <SidebarInset className="min-w-0 bg-surface">
        <AdminHeader
          adminName={adminName}
          adminAvatarUrl={adminAvatarUrl}
          isSuperAdmin={ctx.isSuperAdmin}
          ownTenant={ctx.ownTenant}
          activeTenant={ctx.activeTenant}
          isAllScope={ctx.isAllScope}
          tenants={ctx.allTenants}
        />
        <div className="min-w-0 w-full flex-1 px-3 pt-5 pb-6 md:px-4 md:pt-6 md:pb-8">
          <div className="min-w-0 w-full space-y-5 md:space-y-6">{children}</div>
        </div>
      </SidebarInset>
    </SidebarProvider>
    </AdminSmoothScroll>
  );
}
