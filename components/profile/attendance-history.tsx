import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, CircleCheck, CircleDashed, ChevronRight } from "lucide-react";
import { cn } from "cn";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkMemberAccess } from "@/lib/auth/member-access";
import { MemberTenantSwitcher } from "@/components/rakernas/member-tenant-switcher";
import { Skeleton } from "@/components/ui/skeleton";
import { buttonVariants } from "@/components/ui/button";
import { ATTENDANCE_HISTORY_PATH, buildAttendanceHistory, type HistoryAttendance, type HistorySession } from "@/lib/attendance-history";
import { formatAttendanceDateTime } from "@/lib/display-helpers";
import { hariLabel } from "@/lib/qr-verification";
import { tenantHomePath } from "@/lib/tenant";
import { getMyTenantSlug } from "@/lib/tenant-session";

export async function AttendanceHistoryHero({ title }: { title: string }) {
  const slug = await getMyTenantSlug();
  const homeHref = tenantHomePath(slug);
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
      <p className="mt-3 max-w-2xl text-base text-ink-muted">Catatan kehadiran Anda di setiap sesi Rapat Kerja.</p>
    </header>
  );
}

export function AttendanceHistorySkeleton() {
  return (
    <div role="status" aria-label="Memuat riwayat absensi" aria-busy className="space-y-3">
      <Skeleton className="h-5 w-56 max-w-full" />
      {Array.from({ length: 3 }, (_, i) => (
        <Skeleton key={i} className="h-40 w-full rounded-3xl" />
      ))}
    </div>
  );
}

/** Riwayat absensi milik akun yang sedang login. */
export async function AttendanceHistory() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(ATTENDANCE_HISTORY_PATH)}`);

  const [access, admin] = await Promise.all([checkMemberAccess(), Promise.resolve(createAdminClient())]);
  const tenantId = access.tenantId;
  const tenantName = access.tenant?.nama ?? "Rapat Kerja";

  let sessionsQuery = admin.from("sessions").select("id, nama, hari").order("hari").order("id");
  if (tenantId) sessionsQuery = sessionsQuery.eq("tenant_id", tenantId);

  let attendancesQuery = supabase
    .from("attendances")
    .select("session_id, checked_in_at")
    .eq("guest_id", user.id);
  if (tenantId) attendancesQuery = attendancesQuery.eq("tenant_id", tenantId);

  const [{ data: sessions }, { data: attendances }] = await Promise.all([
    sessionsQuery,
    attendancesQuery,
  ]);

  const { days, attended, total } = buildAttendanceHistory(
    (sessions ?? []) as HistorySession[],
    (attendances ?? []) as HistoryAttendance[],
  );

  return (
    <div className="space-y-5">
      {access.tenant && access.memberships.length > 1 && (
        <MemberTenantSwitcher
          activeTenant={access.tenant}
          memberships={access.memberships}
          variant="compact-tabs"
        />
      )}
      <p className="text-sm text-ink-muted">
        {attended === 0 ? (
          <>Belum ada riwayat absensi di <strong className="font-semibold text-primary">{tenantName}</strong>.</>
        ) : (
          <>
            Hadir di <strong className="font-semibold text-primary">{attended}</strong> dari {total} sesi ({tenantName}).
          </>
        )}
      </p>

      {days.map((day) => (
        <section
          key={day.hari ?? "lain"}
          aria-labelledby={`hari-${day.hari ?? "lain"}`}
          className="rounded-3xl border border-line bg-white p-5 shadow-sm lg:p-6"
        >
          <h2 id={`hari-${day.hari ?? "lain"}`} className="font-heading text-base font-semibold text-primary">
            {hariLabel(day.hari) || "Sesi lain"}
          </h2>
          <ul className="mt-3 divide-y divide-line">
            {day.sessions.map((s) => (
              <li key={s.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                {s.checkedInAt ? (
                  <CircleCheck className="mt-0.5 size-5 shrink-0 text-brand-green" aria-hidden="true" />
                ) : (
                  <CircleDashed className="mt-0.5 size-5 shrink-0 text-ink-muted" aria-hidden="true" />
                )}
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink">{s.nama}</p>
                  <p className={cn("text-xs", s.checkedInAt ? "text-ink" : "text-ink-muted italic")}>
                    {s.checkedInAt ? `Hadir · ${formatAttendanceDateTime(s.checkedInAt)}` : "Belum absen"}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <Link href="/profile" className={cn(buttonVariants({ variant: "outline" }), "h-11 gap-2 rounded-xl px-5")}>
        <ArrowLeft className="size-4" aria-hidden="true" />
        Kembali ke Profil
      </Link>
    </div>
  );
}
