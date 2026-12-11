import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AdminLoginForm } from "@/components/admin/login-form";
import Link from "next/link";
import { Suspense } from "react";
import { AlertCircle, ArrowLeft } from "lucide-react";

type LoginSearchParams = Promise<{ error?: string | string[] }>;

/** Pesan untuk akun yang login tetapi bukan admin. searchParams dibaca di sini (dalam Suspense) agar halaman tetap bisa diprerender. */
async function ForbiddenNotice({ searchParams }: { searchParams: LoginSearchParams }) {
  const { error } = await searchParams;
  if (error !== "forbidden") return null;
  return (
    <div
      role="alert"
      className="mb-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs leading-relaxed text-danger"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>Akun Anda tidak memiliki akses admin. Masuk dengan akun admin.</span>
    </div>
  );
}

export default function AdminLoginPage({ searchParams }: { searchParams: LoginSearchParams }) {
  const eventName =
    process.env.NEXT_PUBLIC_EVENT_NAME || "Silaturahim & Rapat Kerja Nasional BMH 2027";

  return (
    <main className="page-bg min-h-screen flex flex-col items-center justify-center p-5 relative">
      {/* Tombol kembali ke beranda */}
      <div className="absolute top-6 left-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-primary transition-colors py-1.5 px-3 rounded-lg hover:bg-white/80"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Kembali ke Beranda
        </Link>
      </div>

      <div className="w-full max-w-sm space-y-4">
        <div className="text-center space-y-1">
          <div className="inline-block px-3 py-1 rounded-full bg-green-100 text-brand-green-deep text-[11px] font-bold tracking-wider uppercase mb-1">
            Panel Administrasi
          </div>
          <h1 className="font-heading text-lg font-bold text-primary line-clamp-2">
            {eventName}
          </h1>
        </div>

        <Card className="rounded-3xl shadow-sm border-line bg-white/95 backdrop-blur-sm">
          <CardHeader className="text-center pb-2 pt-6">
            <CardTitle className="font-heading text-xl text-primary font-bold">
              Masuk Panitia
            </CardTitle>
            <p className="text-xs text-ink-muted">
              Masukkan kredensial panitia untuk mengelola data kehadiran
            </p>
          </CardHeader>
          <CardContent className="pt-2 pb-6 px-6">
            <Suspense fallback={null}>
              <ForbiddenNotice searchParams={searchParams} />
            </Suspense>
            <AdminLoginForm />
          </CardContent>
        </Card>

        <p className="text-center text-[11px] text-ink-muted">
          Sistem Absensi Digital Lembaga Amil Zakat BMH
        </p>
      </div>
    </main>
  );
}
