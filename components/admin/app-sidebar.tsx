"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Fragment, useState, useTransition } from "react";
import { logoutAdmin } from "@/app/admin/actions";
import {
  ArrowUpRight, BedDouble, BookOpen, ChevronDown, ChevronRight, FilePen, LayoutDashboard,
  LogOut, Monitor, QrCode, ScanLine, Settings, ShieldCheck, Users, X, type LucideIcon,
} from "lucide-react";
import { tenantDisplayPath } from "@/lib/tenant";
import { cn } from "cn";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup,
  SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem,
  SidebarMenuSub, SidebarMenuSubButton, SidebarMenuSubItem, SidebarRail, useSidebar,
} from "@/components/ui/sidebar";

interface AppSidebarProps {
  attendancesCount?: number;
  activeSessionsCount?: number;
  sessions?: { id: number; nama: string }[];
  isSuperAdmin?: boolean;
  activeTenantSlug?: string | null;
  activeTenantName?: string | null;
  isAllScope?: boolean;
}

interface NavigationItem {
  label: string;
  href: string;
  badge?: string;
  external?: boolean;
}

const standaloneButtonClass =
  "h-10 gap-2.5 rounded-[10px] px-2.5 text-[13.5px] font-medium text-[#E4F7EE] transition-colors duration-150 max-md:h-11 " +
  "[&>svg:first-child]:size-4 [&>svg:first-child]:shrink-0 [&>svg:first-child]:text-current " +
  "hover:bg-white/10 hover:text-white " +
  "data-active:bg-sidebar-primary data-active:font-semibold data-active:text-sidebar-primary-foreground " +
  "data-active:hover:bg-sidebar-primary data-active:hover:text-sidebar-primary-foreground";

const groupTriggerClass =
  "h-10 gap-2.5 rounded-[10px] px-2.5 text-[13.5px] font-medium text-[#E4F7EE] transition-colors duration-150 max-md:h-11 " +
  "[&>svg:first-child]:size-4 [&>svg:first-child]:shrink-0 [&>svg:first-child]:text-current " +
  "hover:bg-white/10 hover:text-white data-[panel-open]:text-white";

const subNavButtonClass =
  "relative h-9 flex-1 gap-2 rounded-[10px] px-2.5 text-[13px] font-normal text-[#D5F5E6] transition-colors duration-150 max-md:h-10 " +
  "hover:bg-white/10 hover:text-white " +
  "data-active:bg-sidebar-primary data-active:font-semibold data-active:text-sidebar-primary-foreground " +
  "data-active:hover:bg-sidebar-primary data-active:hover:text-sidebar-primary-foreground";

const subSessionClass =
  "relative h-auto min-h-10 flex-1 gap-2 rounded-[10px] px-2.5 py-2 text-[12px] text-[#D5F5E6]/85 transition-colors duration-150 " +
  "hover:bg-white/10 hover:text-white";

const HOTEL_HREF = "/kelola-konten/kamar-hotel";

export function AppSidebar({
  attendancesCount,
  activeSessionsCount,
  sessions = [],
  isSuperAdmin = false,
  activeTenantSlug = null,
  activeTenantName = null,
  isAllScope = false,
}: AppSidebarProps) {
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();
  const [sessionsOpen, setSessionsOpen] = useState(false);
  const [openOverrides, setOpenOverrides] = useState<Record<string, boolean>>({});
  const { isMobile, setOpenMobile } = useSidebar();

  const closeMobile = () => {
    if (isMobile) setOpenMobile(false);
  };

  const displayHref = tenantDisplayPath(activeTenantSlug, "display");
  const displayAbsenHref = tenantDisplayPath(activeTenantSlug, "display-absen");

  // Admin daerah hanya punya Manajemen User -> menu mandiri; dropdown Administrasi khusus Super Admin.
  const adminGroup: { label: string; icon: LucideIcon; items: NavigationItem[] }[] = isSuperAdmin
    ? [
        {
          label: "Administrasi",
          icon: ShieldCheck,
          items: [
            { label: "Monitoring Daerah", href: "/monitoring-daerah" },
            { label: "Kelola Daerah", href: "/kelola-daerah" },
            { label: "Manajemen User", href: "/manajemen-user" },
          ],
        },
      ]
    : [];

  const groups: { label: string; icon: LucideIcon; items: NavigationItem[] }[] = [
    ...adminGroup,
    {
      label: "Absensi",
      icon: ScanLine,
      items: [
        {
          label: "Rekap Kehadiran",
          href: "/rekap-kehadiran",
          badge: attendancesCount !== undefined ? `${attendancesCount}` : undefined,
        },
        { label: "Scan QR Absensi", href: "/scan-absen" },
        {
          label: "Kelola Sesi Acara",
          href: "/kelola-sesi-acara",
          badge: activeSessionsCount !== undefined ? `${activeSessionsCount} Aktif` : undefined,
        },
        ...(isSuperAdmin
          ? [
              { label: "Cetak QR Absen", href: "/admin/qr" },
              { label: "QR Live Absen", href: "/admin/qr/live" },
            ]
          : []),
      ],
    },
    {
      label: "Kelola Publikasi",
      icon: BookOpen,
      items: [
        { label: "Galeri Kegiatan", href: "/kelola-konten/foto-galeri" },
        { label: "Materi", href: "/kelola-konten/materi-presentasi" },
        { label: "Notula Rapat", href: "/kelola-konten/notula-rapat" },
      ],
    },
    {
      label: "Kelola Konten",
      icon: FilePen,
      items: [
        { label: "Rundown Acara", href: "/kelola-konten/rundown" },
        { label: "Dress Code", href: "/kelola-konten/dress-code" },
        { label: "Fasilitas & Jelajah", href: "/kelola-konten/fasilitas" },
      ],
    },
    {
      label: "Videotron",
      icon: Monitor,
      items: [
        { label: "Buka Videotron", href: displayHref, external: true },
        ...(isSuperAdmin
          ? [{ label: "Videotron Aula", href: displayAbsenHref, external: true }]
          : []),
        { label: "Verifikasi QR Code", href: "/admin/verifikasi-qr", external: true },
      ],
    },
  ];

  const isItemActive = (item: NavigationItem) =>
    !item.external &&
    (pathname === item.href ||
      (item.href !== "/admin/qr" && pathname.startsWith(`${item.href}/`)));


  const renderStandalone = (label: string, href: string, Icon: LucideIcon) => {
    const active = isItemActive({ label, href });
    return (
      <SidebarMenuItem key={href}>
        <SidebarMenuButton
          tooltip={label}
          isActive={active}
          className={standaloneButtonClass}
          render={
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              onClick={closeMobile}
            />
          }
        >
          <Icon aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate">{label}</span>
        </SidebarMenuButton>
      </SidebarMenuItem>
    );
  };

  return (
    <Sidebar collapsible="offcanvas" variant="floating">
      <SidebarHeader className="justify-center border-b border-sidebar-border px-4 pt-4 pb-3.5">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard"
            onClick={closeMobile}
            aria-label="Rapat Kerja BMH — dashboard"
            className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/90 p-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
          >
            <Image
              src="/no-bg-white-logo.png"
              alt="Logo Rapat Kerja BMH 2027"
              width={578}
              height={432}
              className="size-full object-contain"
              preload
            />
          </Link>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="font-heading text-[15px] font-bold text-white">Panel Admin</p>
            <p className="mt-0.5 truncate text-[11px] font-medium text-brand-gold-soft">
              {isAllScope
                ? "Semua Daerah (Nasional)"
                : activeTenantName
                  ? `${activeTenantName} • Rapat Kerja`
                  : "Rapat Kerja BMH 2027"}
            </p>
          </div>
          {isMobile && (
            <button
              type="button"
              aria-label="Tutup sidebar"
              onClick={() => setOpenMobile(false)}
              className="flex size-8 shrink-0 items-center justify-center rounded-lg text-sidebar-foreground/75 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent className="gap-1.5 px-3 py-3">
        <nav aria-label="Navigasi administrasi">
          <SidebarGroup className="p-0">
            <SidebarMenu className="gap-1">
              {renderStandalone("Dashboard", "/dashboard", LayoutDashboard)}
              {!isSuperAdmin && renderStandalone("Manajemen User", "/manajemen-user", Users)}
              {groups.map((group) => {
                const hasActive = group.items.some(isItemActive);
                const isOpen = openOverrides[group.label] ?? hasActive;

                return (
                  <Fragment key={group.label}>
                  <Collapsible
                    open={isOpen}
                    onOpenChange={(open) =>
                      setOpenOverrides((prev) => ({ ...prev, [group.label]: open }))
                    }
                    className="group/collapsible"
                    render={<SidebarMenuItem />}
                  >
                    <CollapsibleTrigger
                      render={
                        <SidebarMenuButton
                          tooltip={group.label}
                          className={cn(
                            groupTriggerClass,
                            hasActive && "font-semibold text-white",
                          )}
                        />
                      }
                    >
                      <group.icon aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate">{group.label}</span>
                      <ChevronRight
                        aria-hidden="true"
                        className="ml-auto size-4 shrink-0 text-[#A9CFC2] transition-transform duration-200 group-data-open/collapsible:rotate-90"
                      />
                    </CollapsibleTrigger>
                    <CollapsibleContent
                      keepMounted
                      className="h-(--collapsible-panel-height) overflow-hidden transition-[height,opacity] duration-200 ease-out data-starting-style:h-0 data-starting-style:opacity-0 data-ending-style:h-0 data-ending-style:opacity-0 [&[hidden]:not([hidden='until-found'])]:hidden"
                    >
                      <SidebarMenuSub className="mx-3.5 mt-1 gap-0.5 border-l border-white/15 py-0.5 pr-0 pl-3">
                        {group.items.map((item) => {
                          const active = isItemActive(item);
                          const isAula = item.href === displayAbsenHref;
                          return (
                            <SidebarMenuSubItem key={item.href}>
                              <div className="flex items-center gap-1">
                                <SidebarMenuSubButton
                                  className={subNavButtonClass}
                                  isActive={active}
                                  render={
                                    <Link
                                      href={item.href}
                                      aria-current={active ? "page" : undefined}
                                      target={item.external ? "_blank" : undefined}
                                      rel={item.external ? "noopener noreferrer" : undefined}
                                      onClick={closeMobile}
                                    />
                                  }
                                >
                                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                                  {item.badge !== undefined && (
                                    <span
                                      className={cn(
                                        "shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold tabular-nums",
                                        active
                                          ? "bg-brand-green-night text-white"
                                          : "bg-brand-gold-soft text-brand-green-night",
                                      )}
                                    >
                                      {item.badge}
                                    </span>
                                  )}
                                  {item.external && (
                                    <ArrowUpRight
                                      aria-hidden="true"
                                      className="size-3.5! shrink-0 text-[#A9CFC2]"
                                    />
                                  )}
                                </SidebarMenuSubButton>
                                {isAula && sessions.length > 0 && (
                                  <button
                                    type="button"
                                    aria-label="Daftar sesi Videotron Aula"
                                    aria-expanded={sessionsOpen}
                                    aria-controls="sidebar-videotron-sessions"
                                    onClick={() => setSessionsOpen((open) => !open)}
                                    className="flex size-8 shrink-0 items-center justify-center rounded-lg text-[#A9CFC2] transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring max-md:size-10"
                                  >
                                    <ChevronDown
                                      aria-hidden="true"
                                      className={cn(
                                        "size-3.5 transition-transform duration-200",
                                        sessionsOpen && "rotate-180",
                                      )}
                                    />
                                  </button>
                                )}
                              </div>
                              {isAula && sessions.length > 0 && sessionsOpen && (
                                <SidebarMenuSub
                                  id="sidebar-videotron-sessions"
                                  className="mx-0 mt-1 ml-2.5 gap-1 border-l border-white/15 py-0.5 pr-0 pl-2.5"
                                >
                                  {sessions.map((session) => (
                                    <SidebarMenuSubItem key={session.id}>
                                      <SidebarMenuSubButton
                                        className={subSessionClass}
                                        render={
                                          <Link
                                            href={tenantDisplayPath(
                                              activeTenantSlug,
                                              "display-absen",
                                              session.id,
                                            )}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            onClick={closeMobile}
                                            title={session.nama}
                                          />
                                        }
                                      >
                                        <span className="flex min-w-0 flex-col gap-0.5">
                                          <span className="text-xs font-medium text-white">
                                            Sesi {session.id}
                                          </span>
                                          <span className="truncate text-[11px] text-[#A9CFC2]">
                                            {session.nama}
                                          </span>
                                        </span>
                                      </SidebarMenuSubButton>
                                    </SidebarMenuSubItem>
                                  ))}
                                </SidebarMenuSub>
                              )}
                            </SidebarMenuSubItem>
                          );
                        })}
                      </SidebarMenuSub>
                    </CollapsibleContent>
                  </Collapsible>
                  {group.label === "Kelola Publikasi" &&
                    renderStandalone("Informasi Kamar Hotel", HOTEL_HREF, BedDouble)}
                  </Fragment>
                );
              })}
              {renderStandalone("Pengaturan", "/pengaturan", Settings)}
            </SidebarMenu>
          </SidebarGroup>
        </nav>
      </SidebarContent>

      <SidebarFooter className="gap-2 border-t border-sidebar-border p-3">
        <SidebarMenu className="gap-1.5">
          {isSuperAdmin && (
            <SidebarMenuItem>
              <SidebarMenuButton
                className="h-10 justify-between rounded-xl border border-sidebar-border bg-[#0F4439] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#155648] hover:text-white max-md:h-11"
                render={<Link href="/absen" target="_blank" rel="noopener noreferrer" onClick={closeMobile} />}
              >
                <QrCode aria-hidden="true" className="text-brand-gold-soft" />
                <span className="flex-1">Buka Halaman Absen</span>
                <ArrowUpRight aria-hidden="true" className="text-[#A9CFC2]" />
              </SidebarMenuButton>
            </SidebarMenuItem>
          )}
          <SidebarMenuItem>
            <SidebarMenuButton
              className="h-9 rounded-[10px] px-3 text-[13px] font-medium text-[#A9CFC2] transition-colors hover:bg-red-500/15 hover:text-red-200 max-md:h-11"
              onClick={() => startTransition(async () => { await logoutAdmin(); })}
              disabled={isPending}
            >
              <LogOut aria-hidden="true" />
              <span>{isPending ? "Keluar..." : "Keluar"}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
