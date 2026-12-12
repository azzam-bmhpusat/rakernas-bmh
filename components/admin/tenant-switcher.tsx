"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Building2, Check, ChevronDown, Globe, Search } from "lucide-react";
import { cn } from "cn";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { switchAdminTenantAction } from "@/app/(admin)/kelola-daerah/actions";
import { ALL_TENANTS_SCOPE, type TenantInfo } from "@/lib/tenant";

interface TenantSwitcherProps {
  isSuperAdmin: boolean;
  ownTenant: TenantInfo;
  activeTenant: TenantInfo | null;
  isAllScope: boolean;
  tenants: TenantInfo[];
  compact?: boolean;
}

export function TenantSwitcher({
  isSuperAdmin,
  ownTenant,
  activeTenant,
  isAllScope,
  tenants,
  compact = false,
}: TenantSwitcherProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [isPending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return tenants;
    return tenants.filter(
      (t) =>
        t.nama.toLowerCase().includes(q) ||
        t.slug.toLowerCase().includes(q) ||
        (t.kota ?? "").toLowerCase().includes(q)
    );
  }, [tenants, search]);

  if (!isSuperAdmin) {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1.5 border border-line text-xs font-semibold text-primary",
          compact
            ? "h-9 rounded-[10px] bg-surface px-2.5"
            : "h-10 rounded-xl bg-secondary/60 px-3"
        )}
      >
        <Building2 className="size-3.5 shrink-0 text-brand-green-text" aria-hidden="true" />
        <span className={cn("truncate", compact ? "max-w-[118px]" : "max-w-[160px] sm:max-w-[220px]")}>
          {ownTenant.nama}
        </span>
      </span>
    );
  }

  const label = isAllScope
    ? "Semua Daerah (Nasional)"
    : activeTenant?.nama ?? ownTenant.nama;

  const handleSelect = (scope: string) => {
    setOpen(false);
    startTransition(async () => {
      const res = await switchAdminTenantAction(scope);
      if (!res.success) {
        toast.error(res.error ?? "Gagal berpindah wilayah.");
        return;
      }
      router.refresh();
    });
  };

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            disabled={isPending}
            aria-label="Pilih workspace wilayah"
            className={cn(
              "flex cursor-pointer items-center border text-xs font-semibold text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
              isAllScope
                ? "border-brand-gold/50 bg-gold-50 hover:bg-gold-100/70"
                : compact
                  ? "border-line bg-surface hover:bg-secondary"
                  : "border-line bg-background hover:bg-secondary",
              compact
                ? "h-9 gap-1.5 rounded-[10px] px-2.5"
                : "h-10 gap-2 rounded-xl px-3"
            )}
          />
        }
      >
        {isAllScope ? (
          <Globe className="size-3.5 shrink-0 text-brand-gold-text" aria-hidden="true" />
        ) : (
          <Building2 className="size-3.5 shrink-0 text-brand-green-text" aria-hidden="true" />
        )}
        <span className={cn("truncate", compact ? "max-w-[116px]" : "max-w-[140px] sm:max-w-[200px]")}>
          {label}
        </span>
        <ChevronDown className="size-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="w-72 rounded-2xl border border-line bg-popover p-2 shadow-lg ring-0"
      >
        <div className="relative mb-2">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-ink-muted" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari daerah..."
            className="h-9 rounded-lg border-line pl-8 text-xs"
            onKeyDown={(e) => e.stopPropagation()}
          />
        </div>
        <div className="max-h-72 space-y-0.5 overflow-y-auto pr-0.5">
          <button
            type="button"
            onClick={() => handleSelect(ALL_TENANTS_SCOPE)}
            className={cn(
              "flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-semibold transition-colors",
              isAllScope
                ? "bg-primary text-white"
                : "text-primary hover:bg-secondary"
            )}
          >
            <span className="flex items-center gap-2">
              <Globe className="size-3.5 shrink-0" />
              Semua Daerah (Ringkasan)
            </span>
            {isAllScope && <Check className="size-3.5 shrink-0" />}
          </button>

          {filtered.map((t) => {
            const selected = !isAllScope && activeTenant?.id === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => handleSelect(t.slug)}
                className={cn(
                  "flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors",
                  selected
                    ? "bg-primary font-semibold text-white"
                    : "text-ink hover:bg-secondary hover:text-primary"
                )}
              >
                <span className="min-w-0 truncate">
                  {t.nama}
                  {!t.isActive && " (Nonaktif)"}
                </span>
                {selected && <Check className="size-3.5 shrink-0" />}
              </button>
            );
          })}
          {filtered.length === 0 && (
            <p className="px-2.5 py-4 text-center text-xs text-ink-muted">
              Daerah tidak ditemukan.
            </p>
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
