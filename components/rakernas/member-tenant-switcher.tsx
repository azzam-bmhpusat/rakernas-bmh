"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { Building2, Check, ChevronDown, ExternalLink, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { switchMemberTenantAction } from "@/app/(site)/profile/actions";
import type { MemberTenantOption } from "@/lib/auth/member-access";
import { extractPublicRouteTenant } from "@/lib/tenant-access";
import { tenantDisplayPath, tenantFormPath, tenantHomePath, type TenantInfo } from "@/lib/tenant";
import { ROLE_LABEL } from "@/lib/user-schema";

export type MemberTenantSwitcherVariant =
  | "dropdown-section"
  | "sheet-section"
  | "profile-cards"
  | "compact-tabs";

interface MemberTenantSwitcherProps {
  activeTenant: TenantInfo;
  memberships: MemberTenantOption[];
  variant: MemberTenantSwitcherVariant;
  /** Dipanggil setelah perpindahan wilayah berhasil (mis. menutup sheet mobile). */
  onSwitched?: () => void;
  className?: string;
}

export function MemberTenantSwitcher({
  activeTenant,
  memberships,
  variant,
  onSwitched,
  className,
}: MemberTenantSwitcherProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [pendingSlug, setPendingSlug] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (memberships.length <= 1) return null;

  const handleSelect = (option: MemberTenantOption) => {
    const slug = option.tenant.slug;
    if (slug === activeTenant.slug || isPending) return;
    setPendingSlug(slug);
    startTransition(async () => {
      try {
        const res = await switchMemberTenantAction(slug);
        if (!res.success) {
          toast.error(res.error ?? "Gagal berpindah wilayah.");
          return;
        }
        toast.success(`Wilayah aktif diubah ke ${option.tenant.nama}.`);
        onSwitched?.();

        const route = extractPublicRouteTenant(pathname);
        if (route) {
          if (route.kind === "form") {
            router.push(tenantFormPath(slug));
          } else if (route.kind === "display") {
            router.push(tenantDisplayPath(slug, "display"));
          } else if (route.kind === "display-absen") {
            router.push(option.tenant.isPusat ? tenantDisplayPath(slug, "display-absen") : tenantDisplayPath(slug, "display"));
          } else {
            router.push(res.homePath ?? tenantHomePath(slug));
          }
        } else {
          router.refresh();
        }
      } finally {
        setPendingSlug(null);
      }
    });
  };

  if (variant === "dropdown-section") {
    return (
      <div className={cn("px-1 py-1", className)}>
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex items-center gap-1.5 px-2 py-1 text-[10px] font-bold tracking-wider text-ink-muted uppercase">
            <Building2 className="size-3 text-brand-green-text" aria-hidden="true" />
            Wilayah Aktif
          </DropdownMenuLabel>
          <div className="mt-0.5 space-y-0.5">
            {memberships.map((m) => {
              const active = m.tenant.slug === activeTenant.slug;
              const busy = isPending && pendingSlug === m.tenant.slug;
              return (
                <DropdownMenuItem
                  key={m.tenant.id}
                  disabled={isPending}
                  onClick={() => handleSelect(m)}
                  className={cn(
                    "flex min-h-9 cursor-pointer items-center justify-between gap-2 rounded-[10px] px-2.5 py-1.5 text-xs",
                    active && "bg-secondary/80 font-semibold text-primary"
                  )}
                >
                  <span className="min-w-0 flex-1 truncate">{m.tenant.nama}</span>
                  {busy ? (
                    <Loader2 className="size-3.5 shrink-0 animate-spin text-primary" aria-hidden="true" />
                  ) : active ? (
                    <Check className="size-3.5 shrink-0 text-brand-green-text" aria-hidden="true" />
                  ) : (
                    <span className="shrink-0 text-[10px] text-ink-muted">{ROLE_LABEL[m.role]}</span>
                  )}
                </DropdownMenuItem>
              );
            })}
          </div>
        </DropdownMenuGroup>
        <DropdownMenuSeparator className="mx-0 my-1 bg-line" />
      </div>
    );
  }

  if (variant === "sheet-section") {
    return (
      <section aria-label="Wilayah Acara" className={cn("space-y-1.5", className)}>
        <p className="px-2 pt-1 pb-0.5 text-[11px] font-bold tracking-[2px] text-[#4F7A72] uppercase">
          Wilayah Acara
        </p>
        <ul className="flex flex-col gap-1.5">
          {memberships.map((m) => {
            const active = m.tenant.slug === activeTenant.slug;
            const busy = isPending && pendingSlug === m.tenant.slug;
            return (
              <li key={m.tenant.id}>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleSelect(m)}
                  className={cn(
                    "flex w-full cursor-pointer items-center gap-3 rounded-[14px] border border-white/90 bg-white/55 px-2.5 py-2 text-left text-sm font-medium text-[#073B33] shadow-[0_2px_8px_#04362F0D] transition-colors hover:bg-white/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active && "bg-white/95 font-semibold text-primary ring-1 ring-primary/25"
                  )}
                >
                  <span
                    className={cn(
                      "flex size-8 shrink-0 items-center justify-center rounded-full bg-[#EEF8F3E6] text-primary",
                      active && "bg-primary text-primary-foreground"
                    )}
                  >
                    {busy ? (
                      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Building2 className="size-4" aria-hidden="true" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate leading-tight">{m.tenant.nama}</span>
                    <span className="block text-[11px] font-normal text-[#4F7A72]">
                      {ROLE_LABEL[m.role]}{m.isPrimary ? " · Asal" : ""}
                    </span>
                  </span>
                  {active && <Check className="size-4 shrink-0 text-brand-green-text" aria-hidden="true" />}
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    );
  }

  if (variant === "compact-tabs") {
    return (
      <div className={cn("flex flex-wrap items-center gap-2", className)} role="tablist" aria-label="Pilih wilayah acara">
        {memberships.map((m) => {
          const active = m.tenant.slug === activeTenant.slug;
          const busy = isPending && pendingSlug === m.tenant.slug;
          return (
            <button
              key={m.tenant.id}
              type="button"
              role="tab"
              aria-selected={active}
              disabled={isPending}
              onClick={() => handleSelect(m)}
              className={cn(
                "inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "border-primary bg-primary text-white shadow-xs"
                  : "border-line bg-white text-primary hover:border-brand-green/40 hover:bg-secondary/60"
              )}
            >
              {busy ? (
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Building2 className="size-3.5" aria-hidden="true" />
              )}
              <span>{m.tenant.nama}</span>
            </button>
          );
        })}
      </div>
    );
  }

  // variant === "profile-cards"
  return (
    <section
      aria-labelledby="member-tenants-title"
      className={cn("rounded-3xl border border-line bg-white p-5 shadow-sm lg:p-6", className)}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold tracking-wider text-brand-green-text uppercase">
            Akses Multi-Wilayah
          </p>
          <h2 id="member-tenants-title" className="mt-0.5 font-heading text-lg font-bold text-primary">
            Wilayah Acara Anda
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Pilih wilayah aktif untuk menampilkan kamar hotel, publikasi, kedatangan, dan riwayat absensi sesuai kegiatan.
          </p>
        </div>
        <Link
          href={tenantHomePath(activeTenant.slug)}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-primary transition-colors hover:border-ring hover:bg-secondary"
        >
          <span>Buka Portal {activeTenant.isPusat ? "Pusat" : activeTenant.nama.replace(/^BMH\s+/i, "")}</span>
          <ExternalLink className="size-3.5" aria-hidden="true" />
        </Link>
      </div>

      <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {memberships.map((m) => {
          const active = m.tenant.slug === activeTenant.slug;
          const busy = isPending && pendingSlug === m.tenant.slug;
          return (
            <button
              key={m.tenant.id}
              type="button"
              disabled={isPending}
              onClick={() => handleSelect(m)}
              className={cn(
                "flex cursor-pointer items-center gap-3 rounded-2xl border p-3.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "border-primary bg-secondary/70 shadow-xs"
                  : "border-line bg-surface/50 hover:border-brand-green/40 hover:bg-white"
              )}
            >
              <span
                className={cn(
                  "flex size-10 shrink-0 items-center justify-center rounded-xl",
                  active ? "bg-primary text-white" : "bg-white text-primary ring-1 ring-line"
                )}
              >
                {busy ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Building2 className="size-4" aria-hidden="true" />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold text-primary">{m.tenant.nama}</span>
                <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-ink-muted">
                  <span>{ROLE_LABEL[m.role]}</span>
                  {m.isPrimary && (
                    <span className="rounded-full bg-gold-50 px-1.5 py-0.5 text-[10px] font-semibold text-brand-gold-text">
                      Asal
                    </span>
                  )}
                </span>
              </span>
              {active && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-brand-green px-2 py-0.5 text-[10px] font-semibold text-brand-green-night">
                  <Check className="size-3" aria-hidden="true" />
                  Aktif
                </span>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}

/** Tombol switcher ringkas opsional untuk desktop navbar bila user memiliki >1 wilayah. */
export function NavbarTenantBadge({
  activeTenant,
  memberships,
}: {
  activeTenant: TenantInfo;
  memberships: MemberTenantOption[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pendingSlug, setPendingSlug] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (memberships.length <= 1) return null;

  const shortName = activeTenant.isPusat
    ? "Pusat"
    : activeTenant.nama.replace(/^BMH\s+/i, "");

  const handleSelect = (option: MemberTenantOption) => {
    const slug = option.tenant.slug;
    if (slug === activeTenant.slug || isPending) return;
    setPendingSlug(slug);
    startTransition(async () => {
      try {
        const res = await switchMemberTenantAction(slug);
        if (!res.success) {
          toast.error(res.error ?? "Gagal berpindah wilayah.");
          return;
        }
        toast.success(`Wilayah aktif diubah ke ${option.tenant.nama}.`);
        const route = extractPublicRouteTenant(pathname);
        if (route) {
          if (route.kind === "form") router.push(tenantFormPath(slug));
          else if (route.kind === "display") router.push(tenantDisplayPath(slug, "display"));
          else if (route.kind === "display-absen") {
            router.push(option.tenant.isPusat ? tenantDisplayPath(slug, "display-absen") : tenantDisplayPath(slug, "display"));
          } else router.push(res.homePath ?? tenantHomePath(slug));
        } else {
          router.refresh();
        }
      } finally {
        setPendingSlug(null);
      }
    });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={isPending}
        render={
          <button
            type="button"
            aria-label={`Ganti wilayah aktif: ${activeTenant.nama}`}
            className="hidden h-9 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-white/90 px-3 text-xs font-semibold text-primary shadow-xs transition-colors hover:border-brand-green/40 hover:bg-secondary/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:inline-flex"
          />
        }
      >
        {isPending ? (
          <Loader2 className="size-3.5 animate-spin text-brand-green-text" aria-hidden="true" />
        ) : (
          <Building2 className="size-3.5 text-brand-green-text" aria-hidden="true" />
        )}
        <span className="max-w-28 truncate">{shortName}</span>
        <ChevronDown className="size-3 text-ink-muted" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-60 rounded-2xl border border-line bg-popover p-1.5 shadow-lg">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="px-2.5 py-1.5 text-[11px] font-semibold text-ink-muted">
            Pilih Wilayah Acara
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          {memberships.map((m) => {
            const active = m.tenant.slug === activeTenant.slug;
            const busy = isPending && pendingSlug === m.tenant.slug;
            return (
              <DropdownMenuItem
                key={m.tenant.id}
                disabled={isPending}
                onClick={() => handleSelect(m)}
                className={cn(
                  "flex min-h-10 cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-xs",
                  active && "bg-secondary/80 font-semibold text-primary"
                )}
              >
                <span className="min-w-0 flex-1 truncate">{m.tenant.nama}</span>
                {busy ? (
                  <Loader2 className="size-3.5 shrink-0 animate-spin" aria-hidden="true" />
                ) : active ? (
                  <Check className="size-3.5 shrink-0 text-brand-green-text" aria-hidden="true" />
                ) : (
                  <span className="shrink-0 text-[10px] text-ink-muted">{ROLE_LABEL[m.role]}</span>
                )}
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
