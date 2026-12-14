"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTransition } from "react";
import { ArrowUpRight, ChevronDown, LogOut, Settings, ShieldCheck } from "lucide-react";
import { logoutAdmin } from "@/app/admin/actions";
import { TenantSwitcher } from "@/components/admin/tenant-switcher";
import { tenantHomePath, type TenantInfo } from "@/lib/tenant";
import {
  Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList,
  BreadcrumbPage, BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarTrigger } from "@/components/ui/sidebar";

const PAGE_META: Record<string, { group: string; label: string }> = {
  "/dashboard": { group: "Administrasi", label: "Dashboard Analitik" },
  "/monitoring-daerah": { group: "Administrasi", label: "Monitoring Daerah" },
  "/kelola-daerah": { group: "Administrasi", label: "Kelola Daerah" },
  "/manajemen-user": { group: "Administrasi", label: "Manajemen User" },
  "/pengaturan": { group: "Administrasi", label: "Pengaturan" },
  "/rekap-kehadiran": { group: "Absensi", label: "Rekap Kehadiran" },
  "/scan-absen": { group: "Absensi", label: "Scan QR Absensi" },
  "/kelola-sesi-acara": { group: "Absensi", label: "Kelola Sesi Acara" },
  "/admin/qr/live": { group: "Absensi", label: "QR Live Absen" },
  "/admin/qr": { group: "Absensi", label: "Cetak QR Absen" },
  "/kelola-konten/rundown": { group: "Kelola Konten", label: "Rundown Acara" },
  "/kelola-konten/dress-code": { group: "Kelola Konten", label: "Dress Code" },
  "/kelola-konten/fasilitas": { group: "Kelola Konten", label: "Fasilitas & Jelajah" },
  "/kelola-konten/kamar-hotel": { group: "Kelola Konten", label: "Kamar Hotel" },
  "/kelola-konten/foto-galeri": { group: "Kelola Publikasi", label: "Galeri Kegiatan" },
  "/kelola-konten/materi-presentasi": { group: "Kelola Publikasi", label: "Materi" },
  "/kelola-konten/notula-rapat/baru": { group: "Kelola Publikasi", label: "Buat Notula Rapat" },
  "/kelola-konten/notula-rapat": { group: "Kelola Publikasi", label: "Notula Rapat" },
  "/kelola-konten": { group: "Kelola Konten", label: "Kelola Konten" },
};

const menuItemClass =
  "min-h-10 cursor-pointer gap-2.5 rounded-lg px-3 text-ink focus:bg-secondary focus:text-primary not-data-[variant=destructive]:focus:**:text-primary data-highlighted:bg-secondary data-highlighted:text-primary";

interface AdminHeaderProps {
  isSuperAdmin: boolean;
  ownTenant: TenantInfo;
  activeTenant: TenantInfo | null;
  isAllScope: boolean;
  tenants: TenantInfo[];
}

export function AdminHeader({
  isSuperAdmin,
  ownTenant,
  activeTenant,
  isAllScope,
  tenants,
}: AdminHeaderProps) {
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();
  const meta = Object.entries(PAGE_META).find(
    ([href]) => pathname === href || pathname.startsWith(`${href}/`),
  )?.[1] ?? { group: "Administrasi", label: "Panel Admin" };

  const siteHref = tenantHomePath(activeTenant?.slug ?? ownTenant.slug);

  return (
    <div className="pointer-events-none sticky top-3 z-30 mt-3 px-3 md:px-4">
      <header className="pointer-events-auto flex h-14 w-full items-center justify-between gap-2 rounded-2xl border border-white/75 bg-white/70 px-3.5 shadow-[0_8px_28px_-8px_rgba(9,80,70,0.14),inset_0_1px_0_rgba(255,255,255,0.85)] ring-1 ring-line/65 backdrop-blur-xl backdrop-saturate-150 transition-shadow sm:gap-3 md:h-[68px] md:px-5">
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3.5">
          <SidebarTrigger
            aria-label="Buka atau tutup sidebar"
            className="size-9 shrink-0 rounded-[10px] border border-line/80 bg-white/65 text-primary shadow-none hover:bg-white/90 hover:text-primary md:size-10 md:rounded-xl"
          />
          <div className="md:hidden">
            <TenantSwitcher
              compact
              isSuperAdmin={isSuperAdmin}
              ownTenant={ownTenant}
              activeTenant={activeTenant}
              isAllScope={isAllScope}
              tenants={tenants}
            />
          </div>
          <Breadcrumb className="hidden min-w-0 md:block" aria-label="Lokasi halaman admin">
            <BreadcrumbList className="flex-nowrap gap-2 text-[13px]">
              <BreadcrumbItem className="shrink-0">
                <BreadcrumbLink
                  render={<Link href="/dashboard" />}
                  className="rounded-sm text-ink-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {meta.group}
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator className="text-ink-muted/50" />
              <BreadcrumbItem className="min-w-0">
                <BreadcrumbPage className="truncate font-semibold text-primary">
                  {meta.label}
                </BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <div className="hidden md:block">
            <TenantSwitcher
              isSuperAdmin={isSuperAdmin}
              ownTenant={ownTenant}
              activeTenant={activeTenant}
              isAllScope={isAllScope}
              tenants={tenants}
            />
          </div>
          <span
            aria-label="Status koneksi realtime"
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-brand-green/30 bg-green-100/50 px-2.5 text-[11px] font-semibold text-brand-green-text md:h-[34px] md:px-3 md:text-xs"
          >
            <span className="size-2 shrink-0 rounded-full bg-brand-green" aria-hidden="true" />
            <span className="md:hidden">Live</span>
            <span className="hidden md:inline">Realtime</span>
          </span>
          <Link
            href={siteHref}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden h-10 items-center gap-1.5 rounded-xl px-2.5 text-[13px] font-medium text-ink-muted transition-colors hover:bg-white/70 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:inline-flex"
          >
            Lihat situs
            <ArrowUpRight aria-hidden="true" className="size-3.5" />
          </Link>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <button
                  type="button"
                  aria-label="Menu administrator"
                  className="group/admin flex size-9 cursor-pointer items-center justify-center rounded-[10px] border border-line/80 bg-green-100/60 text-left transition-colors hover:bg-white/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring data-popup-open:bg-white/90 sm:h-[42px] sm:w-auto sm:gap-2 sm:rounded-xl sm:bg-white/65 sm:px-2.5"
                />
              }
            >
              <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-green-100/50 text-primary">
                <ShieldCheck aria-hidden="true" className="size-4" />
              </span>
              <span className="hidden min-w-0 flex-col leading-tight sm:flex">
                <span className="text-xs font-semibold text-primary">
                  {isSuperAdmin ? "Super Admin" : "Admin Daerah"}
                </span>
                <span className="mt-0.5 max-w-[120px] truncate text-[10px] text-ink-muted">
                  {activeTenant?.nama ?? (isAllScope ? "Semua Daerah" : ownTenant.nama)}
                </span>
              </span>
              <ChevronDown
                aria-hidden="true"
                className="hidden size-3.5 text-ink-muted transition-transform group-data-popup-open/admin:rotate-180 sm:block"
              />
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              sideOffset={8}
              className="w-56 rounded-2xl border border-line bg-popover p-1.5 shadow-lg shadow-brand-green-deep/10 ring-0"
            >
              <DropdownMenuGroup>
                <DropdownMenuLabel className="px-3 py-2 text-[11px] font-semibold text-ink-muted">Panel Administrasi</DropdownMenuLabel>
                <DropdownMenuItem className={menuItemClass} render={<Link href="/pengaturan" />}>
                  <Settings aria-hidden="true" />
                  Pengaturan
                </DropdownMenuItem>
                <DropdownMenuItem className={menuItemClass} render={<Link href={siteHref} target="_blank" rel="noopener noreferrer" />}>
                  <ArrowUpRight aria-hidden="true" />
                  Lihat situs
                </DropdownMenuItem>
                <DropdownMenuSeparator className="mx-1 my-1 bg-line" />
                <DropdownMenuItem
                  variant="destructive"
                  className="min-h-10 cursor-pointer gap-2.5 rounded-lg px-3"
                  disabled={isPending}
                  onClick={() => startTransition(async () => { await logoutAdmin(); })}
                >
                  <LogOut aria-hidden="true" />
                  {isPending ? "Keluar..." : "Keluar"}
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>
    </div>
  );
}
