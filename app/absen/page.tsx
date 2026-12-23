import { Suspense } from "react";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { QrCode } from "lucide-react";
import { createPublicServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { TICKET_COOKIE, verifyTicket, type ScanTicket } from "@/lib/absen-token";
import { getTenantBySlug } from "@/lib/tenant-server";
import { normalizeEventDisplayName } from "@/lib/event-title";
import { SessionPicker, type SessionItem } from "@/components/absen/session-picker";
import type { GuestItem } from "@/components/absen/name-combobox";
import { Skeleton } from "@/components/ui/skeleton";
import { Reveal, RevealItem, RevealStagger } from "@/components/motion/reveal";

type ScanGateReason = "missing" | "expired-qr" | "used";

/** Tiket valid dan belum pernah dipakai untuk absen? */
async function getScanGate(
  searchParams: Promise<{ e?: string | string[] }>
): Promise<{ reason: ScanGateReason; ticket: null } | { reason: null; ticket: ScanTicket }> {
  await connection();
  const [cookieStore, params] = await Promise.all([cookies(), searchParams]);
  const ticket = verifyTicket(cookieStore.get(TICKET_COOKIE)?.value);
  if (!ticket) return { reason: params.e === "qr" ? "expired-qr" : "missing", ticket: null };

  try {
    const supabase = createPublicServerClient();
    const { data } = await supabase
      .from("attendances")
      .select("id")
      .eq("ticket_nonce", ticket.nonce)
      .limit(1);
    if (data && data.length > 0) return { reason: "used", ticket: null };
  } catch (err) {
    console.error("Gagal memeriksa status tiket absen:", err);
  }
  return { reason: null, ticket };
}

const SCAN_GATE_TEXT: Record<ScanGateReason, { title: string; body: string }> = {
  missing: {
    title: "Scan QR di Lokasi Acara",
    body: "Absensi hanya bisa dilakukan dengan memindai QR yang tampil di layar lokasi acara menggunakan HP Anda sendiri.",
  },
  "expired-qr": {
    title: "QR Sudah Kedaluwarsa",
    body: "QR presensi berganti setiap 30 detik. Silakan pindai ulang QR yang sedang tampil di layar lokasi acara.",
  },
  used: {
    title: "QR Sudah Dipakai",
    body: "Satu kali scan hanya untuk satu kali absen. Jika ingin absen di sesi lain, pindai ulang QR di layar lokasi acara.",
  },
};

function ScanGate({ reason }: { reason: ScanGateReason }) {
  const text = SCAN_GATE_TEXT[reason];
  return (
    <Reveal immediate className="w-full space-y-4 rounded-3xl border border-line bg-white/90 p-6 shadow-sm backdrop-blur-md">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-brand-gold-soft bg-gold-50">
        <QrCode className="h-8 w-8 text-brand-gold-text" />
      </div>
      <div className="space-y-1.5">
        <h2 className="font-heading text-lg font-bold text-primary">{text.title}</h2>
        <p className="text-xs leading-relaxed text-ink-muted sm:text-sm">{text.body}</p>
      </div>
    </Reveal>
  );
}

async function SessionPickerLoader({
  searchParams,
}: {
  searchParams: Promise<{ e?: string | string[] }>;
}) {
  const defaultEventName =
    process.env.NEXT_PUBLIC_EVENT_NAME || "Silaturahim & Rapat Kerja BMH 2027";
  const gate = await getScanGate(searchParams);

  if (gate.reason) {
    return (
      <>
        <RevealStagger immediate stagger={0.08} className="space-y-2">
          <RevealItem>
            <span className="inline-block rounded-full border border-brand-green/20 bg-secondary px-3 py-1 text-xs font-semibold text-primary">
              Sistem Presensi Kehadiran
            </span>
          </RevealItem>
          <RevealItem>
            <h1 className="font-heading text-xl leading-snug font-bold tracking-tight text-primary sm:text-2xl">
              {defaultEventName}
            </h1>
          </RevealItem>
        </RevealStagger>
        <ScanGate reason={gate.reason} />
      </>
    );
  }

  const tenant = await getTenantBySlug(gate.ticket.tenantSlug);
  if (!tenant) {
    return <ScanGate reason="expired-qr" />;
  }

  let eventName = tenant.isPusat ? defaultEventName : `Rapat Kerja ${tenant.nama}`;
  let sessions: SessionItem[] = [];
  let guests: GuestItem[] = [];
  let daerahList: string[] = [];

  try {
    const db = createAdminClient();
    const [settingsRes, sessRes, guestsRes] = await Promise.all([
      db.from("event_settings").select("event_name").eq("tenant_id", tenant.id).maybeSingle(),
      db
        .from("sessions")
        .select("id, slug, nama, tanggal, hari, is_active")
        .eq("tenant_id", tenant.id)
        .order("hari", { ascending: true })
        .order("id", { ascending: true }),
      db
        .from("user_tenant_memberships")
        .select("profiles!inner(id, nama, perwakilan_daerah, jabatan, kategori)")
        .eq("tenant_id", tenant.id)
        .not("profiles.nama", "is", null),
    ]);

    if (settingsRes.data?.event_name) {
      eventName = normalizeEventDisplayName(settingsRes.data.event_name as string);
    }

    if (sessRes.data) {
      sessions = sessRes.data as SessionItem[];
    }

    const mappedGuests = (guestsRes.data ?? [])
      .map((m) => {
        const raw = (m as { profiles?: unknown }).profiles;
        return (Array.isArray(raw) ? raw[0] : raw) as GuestItem | null;
      })
      .filter((g): g is GuestItem => Boolean(g?.id && g?.nama))
      .sort((a, b) => a.nama.localeCompare(b.nama, "id"));

    if (mappedGuests.length > 0) {
      guests = mappedGuests;
      const uniqueDaerah = Array.from(
        new Set(guests.map((g) => (g.perwakilan_daerah ?? "").trim()))
      ).filter(Boolean);
      uniqueDaerah.sort((a, b) => a.localeCompare(b, "id"));
      daerahList = uniqueDaerah;
    }
  } catch (err) {
    console.error("Gagal memuat data absen dari Supabase:", err);
  }

  return (
    <>
      <RevealStagger immediate stagger={0.08} className="space-y-2">
        <RevealItem>
          <span className="inline-block rounded-full border border-brand-green/20 bg-secondary px-3 py-1 text-xs font-semibold text-primary">
            {tenant.isPusat ? "Sistem Presensi Kehadiran" : `Presensi · ${tenant.nama}`}
          </span>
        </RevealItem>
        <RevealItem>
          <h1 className="font-heading text-xl leading-snug font-bold tracking-tight text-primary sm:text-2xl">
            {eventName}
          </h1>
        </RevealItem>
        <RevealItem>
          <p className="mx-auto max-w-xs text-xs leading-relaxed text-ink-muted sm:text-sm">
            Silakan pilih sesi kehadiran di bawah ini untuk mencatat konfirmasi absensi Anda.
          </p>
        </RevealItem>
      </RevealStagger>

      <SessionPicker
        sessions={sessions}
        guests={guests}
        daerahList={daerahList}
      />
    </>
  );
}

function SessionPickerSkeleton() {
  return (
    <div className="w-full space-y-3 text-left sm:space-y-4">
      <Skeleton className="h-[96px] w-full rounded-2xl sm:h-[108px] sm:rounded-3xl" />
      <Skeleton className="h-[96px] w-full rounded-2xl sm:h-[108px] sm:rounded-3xl" />
      <Skeleton className="h-[96px] w-full rounded-2xl sm:h-[108px] sm:rounded-3xl" />
    </div>
  );
}

export default function AbsenPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string | string[] }>;
}) {
  return (
    <main className="page-bg flex min-h-screen flex-col justify-between p-4 pb-8 sm:p-6">
      <div className="mx-auto my-auto w-full max-w-md space-y-5 py-2 text-center">
        <Suspense fallback={<SessionPickerSkeleton />}>
          <SessionPickerLoader searchParams={searchParams} />
        </Suspense>

        <Reveal immediate delay={0.4} y={8} className="pt-2 text-center">
          <p className="text-xs text-ink-muted">
            Baitul Maal Hidayatullah &bull; Kehadiran Realtime
          </p>
        </Reveal>
      </div>
    </main>
  );
}
