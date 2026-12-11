import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getAdminContext } from "@/lib/auth/admin-context";
import { allowedRolesForTenant } from "@/lib/user-schema";
import { UserManagement } from "@/components/admin/user-management";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { loadUsers } from "@/lib/user-list";

function UsersSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-10 w-full rounded-2xl" />
      <Skeleton className="h-96 w-full rounded-3xl" />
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

  return (
    <Card className="rounded-2xl border-line bg-white/95 shadow-sm sm:rounded-3xl">
      <CardContent className="p-4 sm:p-6">
        {users ? (
          <UserManagement
            users={users}
            currentUserId={ctx.user.id}
            allowedRoles={allowedRoles}
            isSuperAdmin={ctx.isSuperAdmin}
            isAllScope={ctx.isAllScope}
            activeTenant={ctx.activeTenant}
            tenants={ctx.allTenants}
          />
        ) : (
          <p className="text-sm text-danger">{LOAD_ERROR}</p>
        )}
      </CardContent>
    </Card>
  );
}

export default function ManajemenUserPage() {
  return (
    <Suspense fallback={<UsersSkeleton />}>
      <UsersContent />
    </Suspense>
  );
}
