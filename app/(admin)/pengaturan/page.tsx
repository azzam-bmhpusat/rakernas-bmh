import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getAdminContext } from "@/lib/auth/admin-context";
import { readEventSettings } from "@/lib/event-settings-server";
import { tenantHomePath } from "@/lib/tenant";
import { EventSettingsForm } from "@/components/admin/event-settings-form";
import { Skeleton } from "@/components/ui/skeleton";

export const instant = false;

export async function PengaturanContent() {
  await connection();
  const ctx = await getAdminContext({ allowAllScope: true });
  if (!ctx) redirect("/login");
  const activeTenant = ctx.activeTenant ?? ctx.ownTenant;
  const { settings, error } = await readEventSettings(activeTenant.id);
  return (
    <EventSettingsForm
      key={`${ctx.isAllScope ? "all" : activeTenant.id}:${error ?? "loaded"}:${JSON.stringify(settings)}`}
      initialSettings={settings}
      loadError={error}
      tenantName={activeTenant.nama}
      tenantId={activeTenant.id}
      isPusat={activeTenant.isPusat}
      isAllScope={ctx.isAllScope}
      homeHref={tenantHomePath(activeTenant.slug)}
    />
  );
}

export default function PengaturanPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-3xl" />}>
      <PengaturanContent />
    </Suspense>
  );
}
