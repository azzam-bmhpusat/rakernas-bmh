"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Building2, Check, ChevronDown, Globe, Search } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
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

  if (!isSuperAdmin && tenants.length <= 1) {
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
          {activeTenant?.nama ?? ownTenant.nama}
        </span>
      </span>
    );
  }

  const showAllScope = isSuperAdmin && isAllScope;
  const label = showAllScope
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
    <DropdownMenu modal={false} open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            aria-label="Pilih workspace wilayah"
            className={cn(
              "text-xs font-semibold text-primary",
              showAllScope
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
        {showAllScope ? (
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
        positionMethod="fixed"
        className="w-72 p-2"
      >
        <InputGroup className="mb-2 h-9 rounded-lg border-line">
          <InputGroupAddon className="pl-2.5 text-ink-muted">
            <Search className="size-3.5" aria-hidden="true" />
          </InputGroupAddon>
          <InputGroupInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari daerah..."
            aria-label="Cari daerah"
            className="text-xs"
            onKeyDown={(e) => e.stopPropagation()}
          />
        </InputGroup>
        <div className="max-h-72 space-y-0.5 overflow-y-auto pr-0.5">
          {isSuperAdmin && (
            <Button
              type="button"
              variant={showAllScope ? "default" : "ghost"}
              size="sm"
              onClick={() => handleSelect(ALL_TENANTS_SCOPE)}
              className={cn(
                "w-full justify-between rounded-lg px-2.5 text-xs font-semibold",
                !showAllScope && "text-primary"
              )}
            >
              <span className="flex items-center gap-2">
                <Globe className="size-3.5 shrink-0" />
                Semua Daerah (Ringkasan)
              </span>
              {showAllScope && <Check className="size-3.5 shrink-0" />}
            </Button>
          )}

          {filtered.map((t) => {
            const selected = !showAllScope && activeTenant?.id === t.id;
            return (
              <Button
                key={t.id}
                type="button"
                variant={selected ? "default" : "ghost"}
                size="sm"
                onClick={() => handleSelect(t.slug)}
                className={cn(
                  "w-full justify-between rounded-lg px-2.5 text-xs",
                  selected ? "font-semibold" : "text-ink"
                )}
              >
                <span className="min-w-0 truncate">
                  {t.nama}
                  {!t.isActive && " (Nonaktif)"}
                </span>
                {selected && <Check className="size-3.5 shrink-0" />}
              </Button>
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
