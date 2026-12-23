import Link from "next/link";
import { connection } from "next/server";
import { CalendarClock, ChevronRight, Users } from "lucide-react";
import { cn } from "cn";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { Skeleton } from "@/components/ui/skeleton";
import { buttonVariants } from "@/components/ui/button";
import { ProfileLodgingCard } from "@/components/profile/profile-layout";
import { KedatanganList, type Peserta } from "@/components/rakernas/kedatangan-list";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkMemberAccess } from "@/lib/auth/member-access";
import { tenantHomePath } from "@/lib/tenant";
import { whatsappLink } from "@/lib/profile-contact";

export async function KedatanganHero({ title }: { title: string }) {
  await connection();
  const access = await checkMemberAccess();
  const homeHref = tenantHomePath(access.tenant?.slug);
  return (
    <header>
      <nav aria-label="Breadcrumb" className="flex min-w-0 flex-wrap items-center gap-1.5 text-sm text-ink-muted">
        <Link href={homeHref} className="hover:text-brand-green-deep hover:underline">Beranda</Link>
        <ChevronRight className="size-3.5 shrink-0" aria-hidden />
        <Link href="/profile" className="hover:text-brand-green-deep hover:underline">Profil</Link>
        <ChevronRight className="size-3.5 shrink-0" aria-hidden />
        <span aria-current="page" className="font-medium text-ink dark:text-foreground">{title}</span>
      </nav>
      <h1 className="mt-4 font-heading text-3xl font-bold tracking-tight text-brand-green-deep md:text-5xl dark:text-foreground">
        {title}
      </h1>
      <p className="mt-3 max-w-2xl text-base text-ink-muted">
        Jadwal kedatangan seluruh peserta Rapat Kerja. Hubungi sesama peserta lewat WhatsApp untuk koordinasi keberangkatan.
      </p>
    </header>
  );
}

/** Kontak koordinator transit peserta (WhatsApp). */
const TRANSIT_CONTACT = { nama: "Lukman", phone: "081315591715" };

function TransitContact() {
  const href = whatsappLink(TRANSIT_CONTACT.phone);
  return (
    <a
      href={href ?? undefined}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Koordinasi transit: chat WhatsApp ${TRANSIT_CONTACT.nama} (tab baru)`}
      className="mt-4 flex items-center gap-3 rounded-xl border border-line px-3 py-2.5 transition-colors hover:bg-secondary/60"
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary">
        <WhatsAppIcon className="size-[18px] text-[#25D366]" />
      </span>
      <span className="min-w-0">
        <span className="block text-xs font-medium text-ink-muted">Koordinasi transit</span>
        <span className="block wrap-anywhere text-sm font-semibold text-ink">
          {TRANSIT_CONTACT.nama} – {href?.replace("https://", "")}
        </span>
      </span>
    </a>
  );
}

/** Daftar kedatangan peserta (role `peserta`); dirender di balik ProfileGate karena memuat kontak privat. */
export async function KedatanganPeserta() {
  await connection();
  const access = await checkMemberAccess();
  const db = createAdminClient();
  let peserta: Peserta[] = [];
  if (access.tenantId) {
    const { data } = await db
      .from("user_tenant_memberships")
      .select("profiles!inner(id, nama, perwakilan_daerah, rencana_kedatangan, no_whatsapp)")
      .eq("tenant_id", access.tenantId)
      .eq("role", "peserta")
      .not("profiles.nama", "is", null);
    peserta = ((data ?? []) as unknown as { profiles: Peserta | Peserta[] | null }[])
      .map((m) => (Array.isArray(m.profiles) ? m.profiles[0] : m.profiles))
      .filter((p): p is Peserta => Boolean(p?.id))
      .sort((a, b) => {
        if (a.rencana_kedatangan && b.rencana_kedatangan) {
          const cmp = a.rencana_kedatangan.localeCompare(b.rencana_kedatangan);
          if (cmp !== 0) return cmp;
        } else if (a.rencana_kedatangan) return -1;
        else if (b.rencana_kedatangan) return 1;
        return (a.nama ?? "").localeCompare(b.nama ?? "", "id");
      });
  } else {
    const { data } = await db
      .from("profiles")
      .select("id, nama, perwakilan_daerah, rencana_kedatangan, no_whatsapp")
      .eq("role", "peserta")
      .not("nama", "is", null)
      .order("rencana_kedatangan", { ascending: true, nullsFirst: false })
      .order("nama", { ascending: true });
    peserta = (data ?? []) as Peserta[];
  }
  const terisi = peserta.filter((p) => p.rencana_kedatangan).length;
  const isPusat = access.tenant?.isPusat !== false;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
      <aside className="min-w-0 lg:sticky lg:top-24 lg:order-2">
        <ProfileLodgingCard>
          {isPusat && <TransitContact />}
          <Link
            href="/profile#rencana_kedatangan"
            className={cn(buttonVariants({ variant: "outline" }), "mt-3 h-auto min-h-11 w-full gap-2 rounded-xl px-4 py-2.5 text-center whitespace-normal")}
          >
            <CalendarClock className="size-[18px] shrink-0" aria-hidden />
            Ubah Rencana Kedatangan
          </Link>
        </ProfileLodgingCard>
      </aside>

      <div className="min-w-0 space-y-4 lg:order-1">
        {peserta.length === 0 ? (
          <p className="rounded-3xl border border-line bg-white p-8 text-center text-ink-muted shadow-sm">
            Belum ada data peserta.
          </p>
        ) : (
          <>
            <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <Users className="size-4" aria-hidden />
                <strong className="text-ink tabular-nums">{peserta.length}</strong> peserta
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CalendarClock className="size-4" aria-hidden />
                <strong className="text-ink tabular-nums">{terisi}</strong> sudah mengisi rencana kedatangan
              </span>
            </p>
            <KedatanganList peserta={peserta} />
          </>
        )}
      </div>
    </div>
  );
}

export function KedatanganSkeleton() {
  return (
    <div role="status" aria-label="Memuat konten" aria-busy className="space-y-3">
      <Skeleton className="h-5 w-72 max-w-full" />
      {Array.from({ length: 6 }, (_, i) => (
        <Skeleton key={i} className="h-20 w-full rounded-2xl md:h-12" />
      ))}
    </div>
  );
}
