import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ContentRowData } from "@/components/admin/content-manager";
import { NotulaForm } from "@/components/admin/notula-form";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAdminPage } from "../../../shared";

async function EditNotulaContent({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const [{ id }, ctx] = await Promise.all([params, requireAdminPage()]);
  const idNum = Number(id);
  if (!Number.isInteger(idNum) || idNum <= 0) notFound();

  const activeTenant = ctx.activeTenant ?? ctx.ownTenant;
  const { data, error } = await createAdminClient()
    .from("meeting_minutes")
    .select("*")
    .eq("id", idNum)
    .eq("tenant_id", activeTenant.id)
    .maybeSingle();

  if (error || !data) notFound();

  return <NotulaForm initialRow={data as ContentRowData} tenantName={activeTenant.nama} />;
}

export default function EditNotulaRapatPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<Skeleton className="mx-auto h-96 w-full max-w-4xl rounded-3xl" />}>
      <EditNotulaContent params={params} />
    </Suspense>
  );
}
