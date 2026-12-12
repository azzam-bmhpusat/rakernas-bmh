import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getAdminContext } from "@/lib/auth/admin-context";
import { allowedRolesForTenant } from "@/lib/user-schema";
import { UserManagement } from "@/components/admin/user-management";
import { Skeleton } from "@/components/ui/skeleton";
import { loadUsers } from "@/lib/user-list";

function UsersSkeleton() {
  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-3.5 w-40 rounded-md" />
          <Skeleton className="h-8 w-52 rounded-lg" />
          <Skeleton className="h-4 w-72 rounded-md" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-10 w-28 rounded-xl" />
          <Skeleton className="h-10 w-28 rounded-xl" />
          <Skeleton className="h-10 w-36 rounded-xl" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-28 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-96 w-full rounded-2xl" />
    </div>
  );
}

const LOAD_ERROR =
  "Gagal memuat daftar pengguna. Pastikan migrasi 0008_profiles.sql dan 0009_admin_role_policies.sql sudah dijalankan serta SUPABASE_SERVICE_ROLE_KEY terisi.";

async function UsersContent() {
  await connection();
  const ctx = await getAdminContext({ allowAllScope: true });
  if (!ctx) redirect("/admin/login?error=forbidden");

  const users = await loadUsers({ tenantId: ctx.activeTenantId });
  const isPusatContext = ctx.isAllScope || Boolean(ctx.activeTenant?.isPusat);
  const allowedRoles = allowedRolesForTenant(isPusatContext);

  if (!users) {
    return (
      <div className="rounded-2xl border border-red-200 bg-white p-6 text-sm text-danger shadow-2xs">
        {LOAD_ERROR}
      </div>
    );
  }

  return (
    <UserManagement
      users={users}
      currentUserId={ctx.user.id}
      allowedRoles={allowedRoles}
      isSuperAdmin={ctx.isSuperAdmin}
      isAllScope={ctx.isAllScope}
      activeTenant={ctx.activeTenant}
      tenants={ctx.allTenants}
    />
  );
}

export default function ManajemenUserPage() {
  return (
    <Suspense fallback={<UsersSkeleton />}>
      <UsersContent />
    </Suspense>
  );
}
