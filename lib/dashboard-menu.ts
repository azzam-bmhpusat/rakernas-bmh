import { tenantDisplayPath } from "@/lib/tenant";

/**
 * Kotak bento dashboard: satu per menu sidebar admin (`components/admin/app-sidebar.tsx`).
 * Urutan + ukuran dipilih agar grid 2 dan 4 kolom terisi penuh untuk kedua role
 * (dijaga `tests/dashboard-menu.test.tsx`).
 */
export type BentoKey =
  | "rekap" | "monitoring" | "sesi" | "users" | "scan" | "galeri" | "materi" | "notula"
  | "hotel" | "rundown" | "dresscode" | "fasilitas" | "daerah" | "qr" | "qrLive"
  | "videotron" | "videotronAula" | "verifikasi" | "absen" | "pengaturan";

export type BentoSize = "small" | "wide" | "large";

export interface BentoItem {
  key: BentoKey;
  label: string;
  href: string;
  size: BentoSize;
  /** Dibuka di tab baru (layar videotron / halaman publik). */
  external?: boolean;
  /** Keterangan kotak akses cepat (menu tanpa statistik). */
  description?: string;
}

export function dashboardMenu({
  isSuperAdmin,
  tenantSlug,
}: {
  isSuperAdmin: boolean;
  tenantSlug: string | null;
}): BentoItem[] {
  const superOnly = (...items: BentoItem[]) => (isSuperAdmin ? items : []);

  return [
    { key: "rekap", label: "Rekap Kehadiran", href: "/rekap-kehadiran", size: "large" },
    ...superOnly({ key: "monitoring", label: "Monitoring Daerah", href: "/monitoring-daerah", size: "large" }),
    { key: "sesi", label: "Kelola Sesi Acara", href: "/kelola-sesi-acara", size: "wide" },
    { key: "users", label: "Manajemen User", href: "/manajemen-user", size: "wide" },
    // Admin Daerah punya kotak lebih sedikit; Scan diperlebar agar baris tetap penuh.
    { key: "scan", label: "Scan QR Absensi", href: "/scan-absen", size: isSuperAdmin ? "small" : "wide" },
    { key: "galeri", label: "Galeri Kegiatan", href: "/kelola-konten/foto-galeri", size: "small" },
    { key: "materi", label: "Materi", href: "/kelola-konten/materi-presentasi", size: "small" },
    { key: "notula", label: "Notula Rapat", href: "/kelola-konten/notula-rapat", size: "small" },
    { key: "hotel", label: "Informasi Kamar Hotel", href: "/kelola-konten/kamar-hotel", size: "small" },
    { key: "rundown", label: "Rundown Acara", href: "/kelola-konten/rundown", size: "small" },
    { key: "dresscode", label: "Dress Code", href: "/kelola-konten/dress-code", size: "small" },
    { key: "fasilitas", label: "Fasilitas & Jelajah", href: "/kelola-konten/fasilitas", size: "small" },
    ...superOnly(
      { key: "daerah", label: "Kelola Daerah", href: "/kelola-daerah", size: "small" },
      { key: "qr", label: "Cetak QR Absen", href: "/admin/qr", size: "small", description: "QR presensi siap cetak" },
      { key: "qrLive", label: "QR Live Absen", href: "/admin/qr/live", size: "small", description: "QR dinamis untuk layar" },
    ),
    {
      key: "videotron",
      label: "Buka Videotron",
      href: tenantDisplayPath(tenantSlug, "display"),
      size: "small",
      external: true,
      description: "Layar sambutan peserta",
    },
    ...superOnly({
      key: "videotronAula",
      label: "Videotron Aula",
      href: tenantDisplayPath(tenantSlug, "display-absen"),
      size: "small",
      external: true,
      description: "Layar absensi aula",
    }),
    {
      key: "verifikasi",
      label: "Verifikasi QR Code",
      href: "/admin/verifikasi-qr",
      size: "small",
      external: true,
      description: "Layar verifikasi peserta",
    },
    ...superOnly({
      key: "absen",
      label: "Buka Halaman Absen",
      href: "/absen",
      size: "small",
      external: true,
      description: "Halaman absen peserta",
    }),
    { key: "pengaturan", label: "Pengaturan", href: "/pengaturan", size: "small", description: "Nama acara dan lokasi" },
  ];
}
