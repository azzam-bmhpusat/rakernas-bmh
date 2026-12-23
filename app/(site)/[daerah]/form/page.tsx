import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkMemberAccess } from "@/lib/auth/member-access";
import { PUSAT_SLUG, tenantFormPath } from "@/lib/tenant";
import { getTenantBySlug } from "@/lib/tenant-server";
import { PROFILE_COMPLETE_COLUMNS, isProfileComplete } from "@/lib/profile-contact";
import { getEventSettings } from "@/lib/event-settings-server";
import { SiteFooter } from "@/components/rakernas/site-footer";
import { ParticipantForm, type ParticipantOption } from "@/components/form/participant-form";

export const metadata: Metadata = {
  title: { absolute: "Formulir Data Peserta | Rapat Kerja BMH 2027" },
  applicationName: "Rapat Kerja BMH",
  appleWebApp: { capable: true, title: "Rapat Kerja BMH", statusBarStyle: "default" },
  robots: { index: false, follow: false },
};

async function RegionalFormContent({ params }: { params: Promise<{ daerah: string }> }) {
  await connection();
  const [{ daerah }, access] = await Promise.all([params, checkMemberAccess()]);
  const slug = daerah.trim().toLowerCase();
  if (slug === PUSAT_SLUG) redirect("/form");

  const canAccessForm =
    !access.user ||
    access.isSuperAdmin ||
    access.memberships.some((m) => m.tenant.slug === slug);
  if (!canAccessForm && access.tenant) {
    redirect(tenantFormPath(access.tenant.slug));
  }

  const tenant = await getTenantBySlug(slug);
  if (!tenant || tenant.isPusat) notFound();

  const { data } = await createAdminClient()
    .from("user_tenant_memberships")
    .select(`profiles!inner(id, ${PROFILE_COMPLETE_COLUMNS})`)
    .eq("tenant_id", tenant.id)
    .eq("role", "peserta")
    .not("profiles.nama", "is", null);

  type FormProfileRow = {
    id: string;
    nama: string | null;
    perwakilan_daerah: string | null;
    jabatan: string | null;
    ukuran_baju: string | null;
    no_whatsapp: string | null;
    rencana_kedatangan: string | null;
  };
  const participants: ParticipantOption[] = ((data ?? []) as unknown as { profiles: FormProfileRow | FormProfileRow[] | null }[])
    .map((m) => (Array.isArray(m.profiles) ? m.profiles[0] : m.profiles))
    .filter((p): p is FormProfileRow => Boolean(p?.id))
    .map((p) => ({
      id: p.id,
      nama: p.nama ?? "",
      perwakilan_daerah: p.perwakilan_daerah ?? "",
      complete: isProfileComplete(p, { daerah: true }),
    }))
    .sort((a, b) => a.nama.localeCompare(b.nama, "id"));

  return (
    <>
      <main className="page-bg flex-1 py-8 md:py-12">
        <div className="site-container">
          <div className="mx-auto w-full max-w-3xl space-y-6">
            <header className="text-center">
              <p className="text-xs font-semibold tracking-[0.16em] text-brand-gold-text uppercase">
                Rapat Kerja · {tenant.nama}
              </p>
              <h1 className="mt-1 font-heading text-2xl font-bold text-primary sm:text-3xl">
                Formulir Data Peserta
              </h1>
              <p className="mt-2 text-sm text-ink-muted sm:text-base">
                Pilih nama Anda, lengkapi seluruh data, lalu kirim.
              </p>
            </header>
            <ParticipantForm
              participants={participants}
              role="peserta"
              daerahSlug={tenant.slug}
              isDaerah
            />
          </div>
        </div>
      </main>
      <Suspense fallback={null}>
        <RegionalFormFooter tenantId={tenant.id} />
      </Suspense>
    </>
  );
}

async function RegionalFormFooter({ tenantId }: { tenantId: string }) {
  return (
    <SiteFooter
      className="bg-brand-green-night"
      settings={await getEventSettings(tenantId)}
      showNav={false}
      isDaerah
      rakerwilForm
    />
  );
}

export default function RegionalFormPage({ params }: { params: Promise<{ daerah: string }> }) {
  return (
    <Suspense fallback={<main className="page-bg flex-1" />}>
      <RegionalFormContent params={params} />
    </Suspense>
  );
}
