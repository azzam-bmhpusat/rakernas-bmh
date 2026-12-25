"use client";

import { AdminPage } from "@/components/motion/admin-motion";
import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertTriangle,
  Archive,
  BedDouble,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  Filter as FilterIcon,
  Layers,
  Link2,
  Loader2,
  MoreHorizontal,
  Pencil,
  Plus,
  Power,
  QrCode,
  Search,
  Shuffle,
  Trash2,
  Upload,
  UserRound,
  Users,
} from "lucide-react";
import { cn } from "cn";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { BulkDeleteUsersDialog } from "@/components/admin/bulk-delete-users-dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  type BulkDeleteUsersResult,
  createUserAction,
  deleteUserAction,
  importUsersAction,
  type ImportUsersResult,
  type LinkableUserCandidate,
  searchLinkableUsersAction,
  setUserActiveAction,
  updateUserAction,
  type UserActionResult,
} from "@/app/(admin)/manajemen-user/actions";
import {
  ALL_JABATAN,
  filterUsers,
  formatUserDate,
  isUserProfileComplete,
  type ProfilFilter,
  type UserFilter,
  type UserProfile,
  type UserRow,
  type UserStatusFilter,
} from "@/lib/user-row";
import type { UserExportFormat } from "@/lib/user-export";
import type { UserQrBulkFormat } from "@/lib/user-qr-export";
import { downloadFromEndpoint } from "@/lib/download-file";
import { avatarPublicUrl } from "@/lib/avatar";
import { UserAvatar } from "@/components/auth/user-avatar";
import {
  ADMIN_PROFILE_FIELDS,
  formatArrival,
  isoToWibLocal,
  isProfileComplete,
  whatsappLink,
  wibLocalToIso,
  type AdminProfileInput,
} from "@/lib/profile-contact";
import { UKURAN_BAJU } from "@/lib/participant-options";
import { allowedRolesForTenant, DEFAULT_ROLE, generatePassword, ROLE_LABEL, USER_ROLES, type UserRole } from "@/lib/user-schema";
import type { TenantInfo } from "@/lib/tenant";

type Filter = UserStatusFilter;

const EXPORT_ENDPOINT = "/api/admin/manajemen-user/export";
const QR_EXPORT_ENDPOINT = "/api/admin/manajemen-user/qr";
const IMPORT_TEMPLATE_ENDPOINT = "/api/admin/manajemen-user/import-template";

function buildUserExportUrl(mode: "all" | "filter", filter: UserFilter, format: UserExportFormat): string {
  const params = new URLSearchParams({ mode, format });
  if (mode === "filter") {
    params.set("status", filter.status);
    params.set("jabatan", filter.jabatan);
    params.set("profil", filter.profil ?? "all");
    if (filter.q.trim()) params.set("q", filter.q.trim());
  }
  return `${EXPORT_ENDPOINT}?${params.toString()}`;
}

function buildUserQrBulkUrl(mode: "all" | "filter", filter: UserFilter, format: UserQrBulkFormat): string {
  const params = new URLSearchParams({ mode, format });
  if (mode === "filter") {
    params.set("status", filter.status);
    params.set("jabatan", filter.jabatan);
    params.set("profil", filter.profil ?? "all");
    if (filter.tenant && filter.tenant !== "all") params.set("tenant", filter.tenant);
    if (filter.q.trim()) params.set("q", filter.q.trim());
  }
  return `${QR_EXPORT_ENDPOINT}?${params.toString()}`;
}

const menuItemClassName =
  "flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-3 text-sm font-medium text-ink focus:bg-secondary focus:text-primary";

const ROLE_BADGE_STYLE: Record<UserRole, string> = {
  admin: "border-primary/25 bg-primary text-white",
  direksi_pengurus: "border-brand-gold/45 bg-gold-100 text-brand-gold-text",
  pengawas_pembina: "border-brand-gold/40 bg-gold-50 text-brand-gold-text",
  tamu_undangan: "border-brand-green/30 bg-green-100/70 text-brand-green-deep",
  pengisi_acara: "border-brand-green/30 bg-green-100/70 text-brand-green-deep",
  peserta: "border-line bg-surface text-primary",
  user: "border-line bg-surface text-ink-muted",
};

function RoleBadge({ role }: { role: UserRole }) {
  return (
    <span
      className={cn(
        "inline-flex whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
        ROLE_BADGE_STYLE[role]
      )}
    >
      {ROLE_LABEL[role]}
    </span>
  );
}

const EMPTY_RESULT = "Tidak ada pengguna yang cocok.";
const PAGE_SIZE_OPTIONS = [15, 25, 50, 100, 500] as const;
type PageSizeOption = (typeof PAGE_SIZE_OPTIONS)[number];

/** Menyusun daftar nomor halaman dengan elipsis untuk navigasi cepat. */
function getPageNumbers(current: number, total: number): (number | "ellipsis")[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: (number | "ellipsis")[] = [1];
  const left = Math.max(2, current - 1);
  const right = Math.min(total - 1, current + 1);
  if (left > 2) pages.push("ellipsis");
  for (let p = left; p <= right; p++) pages.push(p);
  if (right < total - 1) pages.push("ellipsis");
  pages.push(total);
  return pages;
}

/** Avatar + nama (fallback nama Google) + penanda akun sendiri (+ opsional email). */
function UserName({ user, isSelf, showEmail = false }: { user: UserRow; isSelf: boolean; showEmail?: boolean }) {
  const { nama, nama_google, avatar_url } = user.profile;
  return (
    <span className="flex min-w-0 items-center gap-3">
      <UserAvatar src={avatarPublicUrl(avatar_url)} name={nama ?? user.email} />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-1.5">
          <span className={cn("min-w-0 break-words font-semibold", nama ? "text-primary" : "text-ink-muted")}>
            {nama ?? (nama_google ? `${nama_google} (Google)` : "—")}
          </span>
          {isSelf && (
            <span className="shrink-0 rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-semibold text-brand-green-deep">
              Anda
            </span>
          )}
        </span>
        {showEmail && (
          <span className="mt-0.5 block truncate text-[11px] font-normal text-ink-muted">
            {user.email}
          </span>
        )}
        {user.isLinkedMember && user.primaryTenantNama && (
          <span className="mt-1 inline-flex w-fit items-center gap-1 rounded-full border border-brand-gold/40 bg-gold-50 px-2 py-0.5 text-[10px] font-semibold text-brand-gold-text">
            <Link2 className="size-2.5 shrink-0" aria-hidden="true" />
            Tautan · {user.primaryTenantNama}
          </span>
        )}
        {!user.isLinkedMember && user.memberships && user.memberships.length > 1 && (
          <span className="mt-1 inline-flex w-fit items-center gap-1 rounded-full border border-brand-green/25 bg-green-100/50 px-2 py-0.5 text-[10px] font-semibold text-brand-green-deep">
            <Link2 className="size-2.5 shrink-0" aria-hidden="true" />
            +{user.memberships.length - 1} wilayah lain
          </span>
        )}
      </span>
    </span>
  );
}

/** Nomor kamar hotel; "—" (atau disembunyikan di kartu mobile) bila belum ada kamar. */
function KamarBadge({ kamar, hideEmpty }: { kamar: string | null; hideEmpty?: boolean }) {
  if (!kamar) return hideEmpty ? null : <span className="text-xs text-ink-muted">—</span>;
  return (
    <span className="inline-flex whitespace-nowrap rounded-full border border-line bg-surface px-2.5 py-0.5 text-[11px] font-semibold text-primary tabular-nums">
      Kamar {kamar}
    </span>
  );
}

/** Menu aksi per pengguna (lihat, edit, aktif/nonaktif, hapus). */
function UserActionsMenu({
  user,
  isSelf,
  isSuperAdmin,
  activeTenantName,
  busy,
  onView,
  onEdit,
  onToggleActive,
  onDelete,
}: {
  user: UserRow;
  isSelf: boolean;
  isSuperAdmin: boolean;
  activeTenantName?: string;
  busy: boolean;
  onView: () => void;
  onEdit: () => void;
  onToggleActive: () => void;
  onDelete: () => void;
}) {
  const isLinkedRegionalAction = Boolean(user.isLinkedMember && !isSuperAdmin);
  const removeLabel = user.isLinkedMember
    ? `Lepas dari ${activeTenantName ?? "wilayah ini"}`
    : "Hapus akun";
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={busy}
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-11 shrink-0 rounded-lg text-primary hover:bg-secondary"
            aria-label={`Aksi untuk ${user.email}`}
          />
        }
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <MoreHorizontal className="h-4 w-4" aria-hidden="true" />}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={4}
        className="w-64 max-w-[calc(100vw-2rem)] rounded-xl border border-line bg-popover p-1.5 shadow-lg [&_[data-slot=dropdown-menu-item]]:whitespace-nowrap"
      >
        <DropdownMenuItem className={menuItemClassName} onClick={onView}>
          <UserRound className="size-4" aria-hidden="true" />
          Lihat Detail Profil
        </DropdownMenuItem>
        <DropdownMenuItem className={menuItemClassName} onClick={onEdit}>
          <Pencil className="size-4" aria-hidden="true" />
          Edit
        </DropdownMenuItem>
        <DropdownMenuItem
          className={menuItemClassName}
          disabled={(isSelf && !user.banned) || isLinkedRegionalAction}
          onClick={onToggleActive}
        >
          <Power className="size-4" aria-hidden="true" />
          {user.banned ? "Aktifkan akun" : "Nonaktifkan akun"}
          {isSelf && !user.banned && <span className="ml-auto text-[11px] text-ink-muted">akun Anda</span>}
          {isLinkedRegionalAction && <span className="ml-auto text-[11px] text-ink-muted">akun asal</span>}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-3 text-sm font-medium"
          disabled={isSelf && !user.isLinkedMember}
          onClick={onDelete}
        >
          <Trash2 className="size-4" aria-hidden="true" />
          {removeLabel}
          {isSelf && !user.isLinkedMember && <span className="ml-auto text-[11px] text-ink-muted">akun Anda</span>}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Dropdown filter (shadcn Select) dengan jumlah per opsi. */
function FilterSelect<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string; count: number }[];
}) {
  return (
    <Select items={options} value={value} onValueChange={(val) => val && onChange(val as T)}>
      <SelectTrigger aria-label={label} className="w-full min-w-0 bg-white text-xs lg:w-48">
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="min-w-(--anchor-width)">
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
            <span className="ml-auto tabular-nums text-ink-muted">{o.count}</span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

interface UserManagementProps {
  users: UserRow[];
  currentUserId: string;
  allowedRoles?: readonly UserRole[];
  isSuperAdmin?: boolean;
  isAllScope?: boolean;
  activeTenant?: TenantInfo | null;
  tenants?: TenantInfo[];
}

export function UserManagement({
  users,
  currentUserId,
  allowedRoles = USER_ROLES,
  isSuperAdmin = false,
  isAllScope = false,
  activeTenant = null,
  tenants = [],
}: UserManagementProps) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [profil, setProfil] = useState<ProfilFilter>("all");
  const [tenantFilter, setTenantFilter] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSizeOption>(15);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [importing, setImporting] = useState(false);
  const [editing, setEditing] = useState<UserRow | null>(null);
  const [toDelete, setToDelete] = useState<UserRow | null>(null);
  const [viewing, setViewing] = useState<UserRow | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const counts = useMemo(
    () => ({
      all: users.length,
      ...(Object.fromEntries(USER_ROLES.map((r) => [r, users.filter((u) => u.role === r).length])) as Record<UserRole, number>),
      inactive: users.filter((u) => u.banned).length,
    }),
    [users]
  );

  const profileContext = useMemo(
    () => ({ tenants, activeTenant }),
    [tenants, activeTenant]
  );

  const visible = useMemo(
    () =>
      filterUsers(
        users,
        {
          status: filter,
          jabatan: ALL_JABATAN,
          q: search,
          profil,
          tenant: isAllScope ? tenantFilter : "all",
        },
        profileContext
      ),
    [users, filter, search, profil, isAllScope, tenantFilter, profileContext]
  );

  const totalPages = Math.max(1, Math.ceil(visible.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedUsers = useMemo(
    () => visible.slice((safePage - 1) * pageSize, safePage * pageSize),
    [visible, safePage, pageSize]
  );
  const startRow = visible.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endRow = Math.min(visible.length, safePage * pageSize);
  const pageNumbers = useMemo(() => getPageNumbers(safePage, totalPages), [safePage, totalPages]);

  const selectableVisible = useMemo(
    () => visible.filter((u) => u.id !== currentUserId),
    [visible, currentUserId]
  );
  const selectablePage = useMemo(
    () => paginatedUsers.filter((u) => u.id !== currentUserId),
    [paginatedUsers, currentUserId]
  );
  const validSelectedIds = useMemo(() => {
    if (selectedIds.size === 0) return selectedIds;
    const allowed = new Set(selectableVisible.map((u) => u.id));
    const next = new Set<string>();
    for (const id of selectedIds) {
      if (allowed.has(id)) next.add(id);
    }
    return next;
  }, [selectedIds, selectableVisible]);
  const selectedUsers = useMemo(
    () => selectableVisible.filter((u) => validSelectedIds.has(u.id)),
    [selectableVisible, validSelectedIds]
  );
  const allPageSelected =
    selectablePage.length > 0 && selectablePage.every((u) => validSelectedIds.has(u.id));
  const somePageSelected = selectablePage.some((u) => validSelectedIds.has(u.id));
  const allFilteredSelected =
    selectableVisible.length > 0 && validSelectedIds.size === selectableVisible.length;
  const showSelectAllBanner =
    allPageSelected && selectableVisible.length > selectablePage.length;
  const allSelectedLinked =
    selectedUsers.length > 0 && selectedUsers.every((u) => u.isLinkedMember);

  const clearSelection = () => {
    setSelectedIds((prev) => (prev.size === 0 ? prev : new Set()));
  };

  const toggleOneSelection = (id: string, checked: boolean) => {
    if (id === currentUserId) return;
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const togglePageSelection = (checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const u of selectablePage) {
        if (checked) next.add(u.id);
        else next.delete(u.id);
      }
      return next;
    });
  };

  const selectAllFiltered = () => {
    setSelectedIds(new Set(selectableVisible.map((u) => u.id)));
  };

  const desktopPageSizeItems = useMemo(
    () => PAGE_SIZE_OPTIONS.map((n) => ({ value: String(n), label: `${n} baris` })),
    []
  );
  const mobilePageSizeItems = useMemo(
    () => PAGE_SIZE_OPTIONS.map((n) => ({ value: String(n), label: `${n} / hal` })),
    []
  );
  const handlePageSizeChange = (val: string | null) => {
    if (!val) return;
    const next = Number(val) as PageSizeOption;
    if (PAGE_SIZE_OPTIONS.includes(next)) {
      setPageSize(next);
      setPage(1);
    }
  };

  const profilCounts = useMemo(() => {
    const lengkap = users.filter((u) => isUserProfileComplete(u, profileContext)).length;
    return {
      all: users.length,
      lengkap,
      tidak_lengkap: users.length - lengkap,
    } satisfies Record<ProfilFilter, number>;
  }, [users, profileContext]);
  const completeProfileCount = profilCounts.lengkap;

  const tenantFilterOptions = useMemo(() => {
    const countsByTenant = new Map<string, number>();
    for (const u of users) {
      if (u.tenantId) countsByTenant.set(u.tenantId, (countsByTenant.get(u.tenantId) ?? 0) + 1);
    }
    return [
      { value: "all", label: "Semua wilayah", count: users.length },
      ...tenants.map((t) => ({ value: t.id, label: t.nama, count: countsByTenant.get(t.id) ?? 0 })),
    ];
  }, [users, tenants]);

  const kamarCounts = useMemo(() => {
    const ada = users.filter((u) => u.kamar !== null).length;
    return { ada, belum: users.length - ada };
  }, [users]);

  const [exporting, setExporting] = useState<UserExportFormat | null>(null);
  const [exportingQr, setExportingQr] = useState<UserQrBulkFormat | null>(null);
  const [downloadingQrId, setDownloadingQrId] = useState<string | null>(null);

  const runExport = async (format: UserExportFormat, mode: "all" | "filter") => {
    if (exporting || exportingQr) return;
    setExporting(format);
    const label = format === "pdf" ? "PDF" : "Excel";
    try {
      await downloadFromEndpoint(
        buildUserExportUrl(mode, { status: filter, jabatan: ALL_JABATAN, q: search, profil }, format),
        `manajemen-user-bmh.${format}`
      );
      toast.success(`${label} ${mode === "all" ? "semua user" : "sesuai filter"} berhasil diunduh.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `Gagal mengekspor ${label}.`);
    } finally {
      setExporting(null);
    }
  };

  const runBulkQrExport = async (format: UserQrBulkFormat, mode: "all" | "filter") => {
    if (exporting || exportingQr) return;
    setExportingQr(format);
    const label = format === "zip" ? "ZIP PNG" : "PDF";
    try {
      await downloadFromEndpoint(
        buildUserQrBulkUrl(
          mode,
          { status: filter, jabatan: ALL_JABATAN, q: search, profil, tenant: isAllScope ? tenantFilter : "all" },
          format,
        ),
        `qr-user-bmh.${format}`
      );
      toast.success(`QR ${mode === "all" ? "semua user" : "sesuai filter"} (${label}) berhasil diunduh.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `Gagal mengunduh QR ${label}.`);
    } finally {
      setExportingQr(null);
    }
  };

  const downloadSingleQr = async (user: UserRow) => {
    if (downloadingQrId) return;
    setDownloadingQrId(user.id);
    try {
      await downloadFromEndpoint(
        `${QR_EXPORT_ENDPOINT}?mode=single&userId=${encodeURIComponent(user.id)}`,
        `qr-${user.id.slice(0, 8)}.png`
      );
      toast.success(`QR Code ${user.profile.nama?.trim() || user.email} berhasil diunduh.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengunduh QR Code.");
    } finally {
      setDownloadingQrId(null);
    }
  };

  const finish = (res: UserActionResult, onSuccess?: () => void) => {
    if (res.success) {
      toast.success(res.message ?? "Berhasil.");
      onSuccess?.();
      router.refresh();
    } else {
      toast.error(res.error ?? "Terjadi kesalahan.");
    }
  };

  const toggleActive = (user: UserRow) => {
    setBusyId(user.id);
    startTransition(async () => {
      const res = await setUserActiveAction(user.id, user.banned);
      setBusyId(null);
      finish(res);
    });
  };

  const confirmDelete = () => {
    if (!toDelete) return;
    const target = toDelete;
    setBusyId(target.id);
    startTransition(async () => {
      const res = await deleteUserAction(target.id, activeTenant?.id);
      setBusyId(null);
      finish(res, () => {
        setToDelete(null);
        setSelectedIds((prev) => {
          if (!prev.has(target.id)) return prev;
          const next = new Set(prev);
          next.delete(target.id);
          return next;
        });
      });
    });
  };

  const handleBulkDeleteCompleted = (res: BulkDeleteUsersResult) => {
    const removed = [...res.deletedIds, ...res.unlinkedIds];
    if (removed.length > 0) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        for (const id of removed) next.delete(id);
        return next;
      });
      toast.success(res.message ?? `${removed.length} akun berhasil diproses.`);
      router.refresh();
    }
    if (res.failed.length > 0) {
      toast.error(
        removed.length === 0
          ? res.error ?? "Gagal memproses akun terpilih."
          : `${res.failed.length} akun gagal diproses.`
      );
    }
  };

  const rowActions = (u: UserRow) => ({
    isSelf: u.id === currentUserId,
    isSuperAdmin,
    activeTenantName: activeTenant?.nama,
    busy: busyId === u.id && isPending,
    onView: () => setViewing(u),
    onEdit: () => setEditing(u),
    onToggleActive: () => toggleActive(u),
    onDelete: () => setToDelete(u),
  });

  const filters: { value: Filter; label: string }[] = [
    { value: "all", label: "Semua peran" },
    ...allowedRoles.map((r) => ({ value: r, label: ROLE_LABEL[r] })),
    { value: "inactive", label: "Nonaktif" },
  ];

  const profilFilters: { value: ProfilFilter; label: string }[] = [
    { value: "all", label: "Semua user" },
    { value: "lengkap", label: "Profil lengkap" },
    { value: "tidak_lengkap", label: "Profil tidak lengkap" },
  ];

  const scopeLabel = isAllScope ? "Semua Daerah" : activeTenant?.nama ?? "BMH Pusat";
  const activeCount = users.length - counts.inactive;
  const completePct = users.length > 0 ? Math.round((completeProfileCount / users.length) * 100) : 0;

  return (
    <AdminPage className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col gap-3.5 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1">
          <p className="text-[11px] font-bold tracking-wider text-brand-green-text uppercase">
            {scopeLabel} &bull; Administrasi
          </p>
          <h1 className="font-heading text-2xl font-bold text-primary sm:text-[28px]">
            Manajemen User
          </h1>
          <p className="text-xs text-ink-muted sm:hidden">
            {users.length} pengguna terdaftar
          </p>
          <p className="hidden text-sm text-ink-muted sm:block">
            Kelola akun peserta, panitia, kamar hotel, dan kelengkapan profil.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-2.5">
          <Button
            type="button"
            onClick={() => setCreating(true)}
            className="col-span-2 h-11 gap-2 rounded-xl bg-primary px-4 text-xs font-semibold text-white hover:bg-brand-green-deep sm:order-3 sm:h-[42px] sm:px-5 sm:text-sm"
          >
            <Plus className="size-4" aria-hidden="true" />
            <span>Tambah User</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={() => setImporting(true)}
            aria-label="Import Excel"
            className="h-10 min-w-0 gap-1.5 rounded-xl border-line bg-white px-3 text-xs font-semibold text-primary hover:bg-secondary sm:order-1 sm:h-[42px] sm:gap-2 sm:px-4"
          >
            <Upload className="size-4" aria-hidden="true" />
            <span>Import Excel</span>
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger
              disabled={exporting !== null || exportingQr !== null}
              render={
                <Button
                  type="button"
                  variant="outline"
                  aria-label="Export Data"
                  className="h-10 min-w-0 gap-1.5 rounded-xl border-line bg-white px-3 text-xs font-semibold text-primary hover:bg-secondary data-popup-open:bg-secondary sm:order-2 sm:h-[42px] sm:gap-2 sm:px-4"
                />
              }
            >
              {exporting !== null || exportingQr !== null ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="size-4" aria-hidden="true" />
              )}
              <span className="truncate">
                <span className="sm:hidden">Export Data</span>
                <span className="hidden sm:inline">Export</span>
              </span>
              <ChevronDown className="size-3.5 text-ink-muted" aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              sideOffset={4}
              className="w-64 rounded-xl border border-line bg-popover p-1.5 shadow-lg"
            >
              <DropdownMenuGroup>
                <DropdownMenuLabel className="px-2.5 py-1.5 text-[11px] font-semibold text-ink-muted">
                  Excel (.xlsx)
                </DropdownMenuLabel>
                <DropdownMenuItem className={menuItemClassName} onClick={() => runExport("xlsx", "all")}>
                  <FileSpreadsheet className="size-4 text-brand-green-text" aria-hidden="true" />
                  Semua user
                  <span className="ml-auto tabular-nums text-ink-muted">{users.length}</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  className={menuItemClassName}
                  disabled={visible.length === 0}
                  onClick={() => runExport("xlsx", "filter")}
                >
                  <FilterIcon className="size-4 text-brand-green-text" aria-hidden="true" />
                  Sesuai filter
                  <span className="ml-auto tabular-nums text-ink-muted">{visible.length}</span>
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuLabel className="px-2.5 py-1.5 text-[11px] font-semibold text-ink-muted">
                  Dokumen PDF (.pdf)
                </DropdownMenuLabel>
                <DropdownMenuItem className={menuItemClassName} onClick={() => runExport("pdf", "all")}>
                  <FileText className="size-4 text-brand-gold-text" aria-hidden="true" />
                  Semua user
                  <span className="ml-auto tabular-nums text-ink-muted">{users.length}</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  className={menuItemClassName}
                  disabled={visible.length === 0}
                  onClick={() => runExport("pdf", "filter")}
                >
                  <Layers className="size-4 text-brand-gold-text" aria-hidden="true" />
                  Sesuai filter
                  <span className="ml-auto tabular-nums text-ink-muted">{visible.length}</span>
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuLabel className="px-2.5 py-1.5 text-[11px] font-semibold text-ink-muted">
                  QR Code Absensi
                </DropdownMenuLabel>
                <DropdownMenuItem
                  className={menuItemClassName}
                  disabled={users.length === 0}
                  onClick={() => void runBulkQrExport("pdf", "all")}
                >
                  <QrCode className="size-4 text-brand-green-text" aria-hidden="true" />
                  QR Semua User (PDF Cetak)
                  <span className="ml-auto tabular-nums text-ink-muted">{users.length}</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  className={menuItemClassName}
                  disabled={visible.length === 0}
                  onClick={() => void runBulkQrExport("pdf", "filter")}
                >
                  <QrCode className="size-4 text-brand-gold-text" aria-hidden="true" />
                  QR Sesuai Filter (PDF Cetak)
                  <span className="ml-auto tabular-nums text-ink-muted">{visible.length}</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  className={menuItemClassName}
                  disabled={users.length === 0}
                  onClick={() => void runBulkQrExport("zip", "all")}
                >
                  <Archive className="size-4 text-brand-green-text" aria-hidden="true" />
                  QR Semua User (ZIP PNG)
                  <span className="ml-auto tabular-nums text-ink-muted">{users.length}</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  className={menuItemClassName}
                  disabled={visible.length === 0}
                  onClick={() => void runBulkQrExport("zip", "filter")}
                >
                  <Archive className="size-4 text-brand-gold-text" aria-hidden="true" />
                  QR Sesuai Filter (ZIP PNG)
                  <span className="ml-auto tabular-nums text-ink-muted">{visible.length}</span>
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Strip 4 KPI Cards (1 lebar + 2 sejajar di Mobile, 4 Kolom di Desktop) */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <div className="col-span-2 flex flex-col justify-between rounded-2xl border border-line bg-white p-4 shadow-2xs sm:p-5 transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-sm motion-reduce:transition-none motion-reduce:hover:translate-y-0 lg:col-span-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-ink-muted">Total User</span>
            <span className="hidden size-8 shrink-0 items-center justify-center rounded-[10px] bg-green-100/60 text-brand-green-text sm:flex">
              <Users className="size-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 font-heading text-2xl font-bold text-primary tabular-nums sm:text-[28px]">
            {users.length}
          </p>
          <span className="mt-2.5 inline-flex w-fit items-center rounded-full bg-green-100/60 px-2.5 py-0.5 text-[11px] font-semibold text-brand-green-text">
            Aktif {activeCount} &bull; Nonaktif {counts.inactive}
          </span>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-line bg-white p-4 shadow-2xs sm:p-5 transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-sm motion-reduce:transition-none motion-reduce:hover:translate-y-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-ink-muted">Sudah Ada Kamar</span>
            <span className="hidden size-8 shrink-0 items-center justify-center rounded-[10px] bg-surface text-primary sm:flex">
              <BedDouble className="size-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 font-heading text-2xl font-bold text-primary tabular-nums sm:text-[28px]">
            {kamarCounts.ada}
          </p>
          <span className="mt-2.5 inline-flex w-fit items-center rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-semibold text-ink-muted">
            {kamarCounts.belum} belum diatur
          </span>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-line bg-white p-4 shadow-2xs sm:p-5 transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-sm motion-reduce:transition-none motion-reduce:hover:translate-y-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-ink-muted">Profil Lengkap</span>
            <span className="hidden size-8 shrink-0 items-center justify-center rounded-[10px] bg-gold-50 text-brand-gold-text sm:flex">
              <ClipboardCheck className="size-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 font-heading text-2xl font-bold text-primary tabular-nums sm:text-[28px]">
            {completeProfileCount}
          </p>
          <span className="mt-2.5 inline-flex w-fit items-center rounded-full bg-gold-50 px-2.5 py-0.5 text-[11px] font-semibold text-brand-gold-text">
            {completePct}% terisi penuh
          </span>
        </div>
      </div>

      {/* Desktop: Unified Table Card */}
      <div className="hidden overflow-hidden rounded-2xl border border-line bg-white shadow-2xs lg:block">
        <div className="flex flex-wrap items-center gap-2.5 border-b border-line p-4">
          <div className="relative min-w-0 flex-1">
            <Search className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
                clearSelection();
              }}
              placeholder="Cari nama, email, daerah, kamar…"
              title="Cari nama, email, daerah, jabatan, no. WA, nomor kamar"
              aria-label="Cari pengguna"
              className="h-10 rounded-xl border-line bg-surface pl-9 text-xs focus-visible:ring-ring"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <FilterSelect
              label="Filter peran dan status"
              value={filter}
              onChange={(v) => {
                setFilter(v);
                setPage(1);
                clearSelection();
              }}
              options={filters.map((f) => ({ ...f, count: counts[f.value] }))}
            />
            <FilterSelect
              label="Filter kelengkapan profil"
              value={profil}
              onChange={(v) => {
                setProfil(v);
                setPage(1);
                clearSelection();
              }}
              options={profilFilters.map((f) => ({ ...f, count: profilCounts[f.value] }))}
            />
            {isAllScope && tenants.length > 0 && (
              <FilterSelect
                label="Filter wilayah"
                value={tenantFilter}
                onChange={(v) => {
                  setTenantFilter(v);
                  setPage(1);
                  clearSelection();
                }}
                options={tenantFilterOptions}
              />
            )}
          </div>
        </div>

        {validSelectedIds.size > 0 && (
          <div
            className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-secondary/50 px-4 py-2.5"
            role="region"
            aria-label="Aksi massal pengguna terpilih"
          >
            <div className="flex items-center gap-2.5 text-xs">
              <span className="inline-flex items-center rounded-full bg-primary px-2.5 py-0.5 font-semibold text-white tabular-nums">
                {validSelectedIds.size} dipilih
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={clearSelection}
                className="h-8 px-2 text-xs font-medium text-ink-muted hover:text-primary"
              >
                Batalkan
              </Button>
            </div>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => setBulkDeleteOpen(true)}
              className="h-8 gap-1.5 rounded-lg px-3 text-xs font-semibold"
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
              {allSelectedLinked
                ? `Lepas Terpilih (${validSelectedIds.size})`
                : `Hapus Terpilih (${validSelectedIds.size})`}
            </Button>
          </div>
        )}

        {showSelectAllBanner && (
          <div className="border-b border-line bg-secondary/75 px-4 py-2 text-center text-xs text-primary">
            {allFilteredSelected ? (
              <>
                Semua <strong className="tabular-nums">{selectableVisible.length}</strong> pengguna sesuai
                filter dipilih.{" "}
                <Button
                  type="button"
                  variant="link"
                  size="xs"
                  onClick={clearSelection}
                  className="h-auto p-0 text-xs font-semibold text-primary underline"
                >
                  Batalkan pilihan
                </Button>
              </>
            ) : (
              <>
                Semua <strong className="tabular-nums">{selectablePage.length}</strong> pengguna di halaman
                ini dipilih.{" "}
                <Button
                  type="button"
                  variant="link"
                  size="xs"
                  onClick={selectAllFiltered}
                  className="h-auto p-0 text-xs font-semibold text-primary underline"
                >
                  Pilih semua {selectableVisible.length} pengguna sesuai filter
                </Button>
              </>
            )}
          </div>
        )}

        <Table>
          <TableHeader className="bg-surface">
            <TableRow className="border-line hover:bg-surface">
              <TableHead className="w-10 text-center">
                <Checkbox
                  checked={allPageSelected}
                  indeterminate={!allPageSelected && somePageSelected}
                  disabled={selectablePage.length === 0}
                  onCheckedChange={(checked) => togglePageSelection(Boolean(checked))}
                  aria-label="Pilih semua pengguna di halaman ini"
                />
              </TableHead>
              <TableHead className="w-12 text-center text-xs font-bold text-ink-muted">No.</TableHead>
              <TableHead className="text-xs font-bold text-ink-muted">Nama</TableHead>
              <TableHead className="text-xs font-bold text-ink-muted">Perwakilan Daerah</TableHead>
              <TableHead className="text-xs font-bold text-ink-muted">Jabatan</TableHead>
              <TableHead className="text-xs font-bold text-ink-muted">Kamar</TableHead>
              <TableHead className="text-xs font-bold text-ink-muted">Peran</TableHead>
              <TableHead className="text-right text-xs font-bold text-ink-muted">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginatedUsers.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="py-12 text-center text-sm text-ink-muted">
                  {EMPTY_RESULT}
                </TableCell>
              </TableRow>
            ) : (
              paginatedUsers.map((u, index) => {
                const isSelf = u.id === currentUserId;
                const isSelected = validSelectedIds.has(u.id);
                return (
                <TableRow
                  key={u.id}
                  data-state={isSelected ? "selected" : undefined}
                  className={cn(
                    "border-line",
                    isSelected ? "bg-secondary/60 hover:bg-secondary/80" : "hover:bg-surface/60"
                  )}
                >
                  <TableCell className="text-center">
                    <Checkbox
                      checked={isSelected}
                      disabled={isSelf}
                      onCheckedChange={(checked) => toggleOneSelection(u.id, Boolean(checked))}
                      aria-label={
                        isSelf
                          ? `Tidak dapat memilih akun Anda sendiri (${u.email})`
                          : `Pilih ${u.profile.nama ?? u.email}`
                      }
                    />
                  </TableCell>
                  <TableCell className="text-center text-xs font-medium text-ink-muted tabular-nums">
                    {(safePage - 1) * pageSize + index + 1}
                  </TableCell>
                  <TableCell className="min-w-52 text-sm whitespace-normal">
                    <UserName user={u} isSelf={isSelf} showEmail />
                  </TableCell>
                  <TableCell
                    className={cn(
                      "min-w-28 text-xs font-medium whitespace-normal",
                      u.profile.perwakilan_daerah ? "text-ink" : "text-ink-muted"
                    )}
                  >
                    {u.profile.perwakilan_daerah ?? "—"}
                  </TableCell>
                  <TableCell
                    className={cn(
                      "min-w-28 text-xs font-medium whitespace-normal",
                      u.profile.jabatan ? "text-ink" : "text-ink-muted"
                    )}
                  >
                    {u.profile.jabatan ?? "—"}
                  </TableCell>
                  <TableCell>
                    <KamarBadge kamar={u.kamar} />
                  </TableCell>
                  <TableCell>
                    <RoleBadge role={u.role} />
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center justify-end gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={downloadingQrId === u.id}
                        onClick={() => void downloadSingleQr(u)}
                        title={`Unduh QR Absensi ${u.profile.nama ?? u.email}`}
                        aria-label={`Unduh QR Absensi ${u.profile.nama ?? u.email}`}
                        className="h-8 shrink-0 gap-1.5 rounded-lg border-brand-green/30 bg-green-100/40 px-2.5 text-xs font-semibold text-primary hover:bg-green-100"
                      >
                        {downloadingQrId === u.id ? (
                          <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <Download className="size-3.5 text-brand-green-text" aria-hidden="true" />
                        )}
                        <span>QR Absensi</span>
                      </Button>
                      <UserActionsMenu user={u} {...rowActions(u)} />
                    </div>
                  </TableCell>
                </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 text-xs text-ink-muted">
          <div className="flex flex-wrap items-center gap-3">
            <span className="tabular-nums">
              Menampilkan {startRow}–{endRow} dari {visible.length} pengguna
            </span>
            <Select
              items={desktopPageSizeItems}
              value={String(pageSize)}
              onValueChange={handlePageSizeChange}
            >
              <SelectTrigger
                size="sm"
                aria-label="Jumlah baris per halaman"
                className="w-28 bg-white text-xs text-primary"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="w-(--anchor-width) min-w-0">
                {desktopPageSizeItems.map((item) => (
                  <SelectItem key={item.value} value={item.value} className="text-xs">
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {visible.length > 0 && (
            <nav aria-label="Navigasi halaman tabel" className="flex items-center gap-1">
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                aria-label="Halaman sebelumnya"
                className="size-8 rounded-lg border-line bg-white"
              >
                <ChevronLeft className="size-4" aria-hidden="true" />
              </Button>
              {pageNumbers.map((item, idx) =>
                item === "ellipsis" ? (
                  <span
                    key={`ellipsis-${idx}`}
                    aria-hidden="true"
                    className="px-1.5 text-xs text-ink-muted select-none"
                  >
                    …
                  </span>
                ) : (
                  <Button
                    key={item}
                    type="button"
                    variant={item === safePage ? "default" : "outline"}
                    size="icon-sm"
                    onClick={() => setPage(item)}
                    aria-label={`Halaman ${item}`}
                    aria-current={item === safePage ? "page" : undefined}
                    className={cn(
                      "size-8 rounded-lg text-xs font-semibold tabular-nums",
                      item === safePage
                        ? "border-primary bg-primary text-white hover:bg-brand-green-night"
                        : "border-line bg-white text-ink hover:bg-secondary hover:text-primary"
                    )}
                  >
                    {item}
                  </Button>
                )
              )}
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                aria-label="Halaman berikutnya"
                className="size-8 rounded-lg border-line bg-white"
              >
                <ChevronRight className="size-4" aria-hidden="true" />
              </Button>
            </nav>
          )}
        </div>
      </div>

      {/* Mobile: Search & Filter + Kartu Pengguna Terpisah */}
      <div className="space-y-3 lg:hidden">
        <div className="relative">
          <Search className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
              clearSelection();
            }}
            placeholder="Cari nama, daerah, kamar…"
            aria-label="Cari pengguna"
            className="h-11 rounded-xl border-line bg-white pl-10 text-base focus-visible:ring-ring"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <FilterSelect
            label="Filter peran dan status"
            value={filter}
            onChange={(v) => {
              setFilter(v);
              setPage(1);
              clearSelection();
            }}
            options={filters.map((f) => ({ ...f, count: counts[f.value] }))}
          />
          <div>
            <FilterSelect
              label="Filter kelengkapan profil"
              value={profil}
              onChange={(v) => {
                setProfil(v);
                setPage(1);
                clearSelection();
              }}
              options={profilFilters.map((f) => ({ ...f, count: profilCounts[f.value] }))}
            />
          </div>
          {isAllScope && tenants.length > 0 && (
            <div className="col-span-2">
              <FilterSelect
                label="Filter wilayah"
                value={tenantFilter}
                onChange={(v) => {
                  setTenantFilter(v);
                  setPage(1);
                  clearSelection();
                }}
                options={tenantFilterOptions}
              />
            </div>
          )}
        </div>

        {selectablePage.length > 0 && (
          <div className="space-y-2 rounded-2xl border border-line bg-white px-3.5 py-2.5 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <label className="flex min-h-8 cursor-pointer items-center gap-2.5 text-xs font-medium text-primary select-none">
                <Checkbox
                  checked={allPageSelected}
                  indeterminate={!allPageSelected && somePageSelected}
                  disabled={selectablePage.length === 0}
                  onCheckedChange={(checked) => togglePageSelection(Boolean(checked))}
                  aria-label="Pilih semua pengguna di halaman ini"
                />
                <span>Pilih semua di halaman ini</span>
              </label>
              {validSelectedIds.size > 0 && (
                <span className="shrink-0 rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-semibold text-brand-green-deep tabular-nums">
                  {validSelectedIds.size} dipilih
                </span>
              )}
            </div>
            {showSelectAllBanner && (
              <div className="rounded-xl bg-secondary/75 px-3 py-1.5 text-center text-[11px] text-primary">
                {allFilteredSelected ? (
                  <Button
                    type="button"
                    variant="link"
                    size="xs"
                    onClick={clearSelection}
                    className="h-auto p-0 text-[11px] font-semibold text-primary underline"
                  >
                    Semua {selectableVisible.length} sesuai filter dipilih · Batalkan
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="link"
                    size="xs"
                    onClick={selectAllFiltered}
                    className="h-auto p-0 text-[11px] font-semibold text-primary underline"
                  >
                    Pilih semua {selectableVisible.length} pengguna sesuai filter
                  </Button>
                )}
              </div>
            )}
          </div>
        )}

        <ul className="space-y-2.5" aria-label="Daftar pengguna">
          {paginatedUsers.length === 0 ? (
            <li className="rounded-2xl border border-line bg-white px-4 py-10 text-center text-sm text-ink-muted shadow-2xs">
              {EMPTY_RESULT}
            </li>
          ) : (
            paginatedUsers.map((u) => {
              const isSelf = u.id === currentUserId;
              const isSelected = validSelectedIds.has(u.id);
              return (
              <li
                key={u.id}
                className={cn(
                  "flex items-start gap-2 rounded-2xl border p-3.5 shadow-2xs transition-colors",
                  isSelected ? "border-primary/40 bg-secondary/40" : "border-line bg-white"
                )}
              >
                <div className="flex shrink-0 pt-2">
                  <Checkbox
                    checked={isSelected}
                    disabled={isSelf}
                    onCheckedChange={(checked) => toggleOneSelection(u.id, Boolean(checked))}
                    aria-label={
                      isSelf
                        ? `Tidak dapat memilih akun Anda sendiri (${u.email})`
                        : `Pilih ${u.profile.nama ?? u.email}`
                    }
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="text-sm">
                    <UserName user={u} isSelf={isSelf} />
                  </div>
                  <p className={cn("pl-[2.75rem] text-xs", u.profile.perwakilan_daerah ? "text-ink-muted" : "text-ink-muted/70")}>
                    {u.profile.perwakilan_daerah ?? "Daerah belum diisi"}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 pl-[2.75rem]">
                    <KamarBadge kamar={u.kamar} hideEmpty />
                    <RoleBadge role={u.role} />
                  </div>
                  <div className="pl-[2.75rem] pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={downloadingQrId === u.id}
                      onClick={() => void downloadSingleQr(u)}
                      title={`Unduh QR Absensi ${u.profile.nama ?? u.email}`}
                      aria-label={`Unduh QR Absensi ${u.profile.nama ?? u.email}`}
                      className="h-8 gap-1.5 rounded-lg border-brand-green/30 bg-green-100/40 px-3 text-xs font-semibold text-primary hover:bg-green-100"
                    >
                      {downloadingQrId === u.id ? (
                        <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Download className="size-3.5 text-brand-green-text" aria-hidden="true" />
                      )}
                      <span>QR Absensi</span>
                    </Button>
                  </div>
                </div>
                <UserActionsMenu user={u} {...rowActions(u)} />
              </li>
              );
            })
          )}
        </ul>

        {visible.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-white px-3.5 py-2.5 text-xs text-ink-muted shadow-2xs">
            <div className="flex items-center gap-2">
              <Select
                items={mobilePageSizeItems}
                value={String(pageSize)}
                onValueChange={handlePageSizeChange}
              >
                <SelectTrigger
                  size="sm"
                  aria-label="Jumlah baris per halaman"
                  className="h-8 w-24 bg-white text-xs text-primary"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="w-(--anchor-width) min-w-0">
                  {mobilePageSizeItems.map((item) => (
                    <SelectItem key={item.value} value={item.value} className="text-xs">
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <span className="tabular-nums">
                {startRow}–{endRow} dari {visible.length}
              </span>
            </div>
            {totalPages > 1 && (
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  aria-label="Halaman sebelumnya"
                  className="size-8 rounded-lg border-line"
                >
                  <ChevronLeft className="size-4" aria-hidden="true" />
                </Button>
                <span className="px-1.5 font-semibold text-primary tabular-nums">
                  {safePage}/{totalPages}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  aria-label="Halaman berikutnya"
                  className="size-8 rounded-lg border-line"
                >
                  <ChevronRight className="size-4" aria-hidden="true" />
                </Button>
              </div>
            )}
          </div>
        )}

        {validSelectedIds.size > 0 && (
          <div
            className="sticky bottom-3 z-30 flex items-center justify-between gap-2 rounded-2xl border border-primary/25 bg-white/95 p-3 shadow-lg backdrop-blur-sm"
            role="region"
            aria-label="Aksi massal pengguna terpilih"
          >
            <div className="flex min-w-0 items-center gap-2">
              <span className="shrink-0 text-xs font-semibold text-primary tabular-nums">
                {validSelectedIds.size} dipilih
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={clearSelection}
                className="h-9 px-2 text-xs text-ink-muted hover:text-primary"
              >
                Batal
              </Button>
            </div>
            <Button
              type="button"
              variant="destructive-solid"
              size="sm"
              onClick={() => setBulkDeleteOpen(true)}
              className="min-h-10 shrink-0 gap-1.5 rounded-xl px-3.5 text-xs font-semibold"
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
              {allSelectedLinked
                ? `Lepas (${validSelectedIds.size})`
                : `Hapus (${validSelectedIds.size})`}
            </Button>
          </div>
        )}
      </div>

      <BulkDeleteUsersDialog
        open={bulkDeleteOpen}
        users={selectedUsers}
        activeTenantId={activeTenant?.id}
        activeTenantName={activeTenant?.nama}
        onClose={() => setBulkDeleteOpen(false)}
        onCompleted={handleBulkDeleteCompleted}
      />

      <CreateUserDialog
        open={creating}
        onClose={() => setCreating(false)}
        finish={finish}
        isSuperAdmin={isSuperAdmin}
        isAllScope={isAllScope}
        activeTenant={activeTenant}
        tenants={tenants}
      />
      <EditUserDialog
        key={editing?.id ?? "none"}
        user={editing}
        isSelf={editing?.id === currentUserId}
        isSuperAdmin={isSuperAdmin}
        onClose={() => setEditing(null)}
        finish={finish}
        tenants={tenants}
        activeTenant={activeTenant}
      />
      <ImportUsersDialog
        open={importing}
        onClose={() => setImporting(false)}
        onImported={() => router.refresh()}
        isSuperAdmin={isSuperAdmin}
        isAllScope={isAllScope}
        activeTenant={activeTenant}
        tenants={tenants}
      />
      <ProfileDetailDialog
        tenants={tenants}
        activeTenant={activeTenant}
        user={viewing}
        onClose={() => setViewing(null)}
        onEdit={(u) => {
          setViewing(null);
          setEditing(u);
        }}
      />

      <Dialog open={Boolean(toDelete)} onOpenChange={(open) => !open && setToDelete(null)}>
        <DialogContent className="max-w-md rounded-2xl p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-heading text-lg font-bold text-danger">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              {toDelete?.isLinkedMember
                ? `Lepas dari ${activeTenant?.nama ?? "wilayah ini"}?`
                : "Hapus akun?"}
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed text-ink-muted">
              {toDelete?.isLinkedMember ? (
                <>
                  Keanggotaan <strong className="text-ink">{toDelete.email}</strong> di{" "}
                  <strong className="text-ink">{activeTenant?.nama ?? "wilayah ini"}</strong> akan dicabut
                  (termasuk kamar hotel di wilayah ini bila ada). Akun dan data asal di{" "}
                  <strong className="text-ink">{toDelete.primaryTenantNama ?? "wilayah asal"}</strong> tetap
                  aktif dan tidak terhapus.
                </>
              ) : (
                <>
                  Akun <strong className="text-ink">{toDelete?.email}</strong> akan dihapus permanen dan tidak bisa login lagi.
                  Tindakan ini tidak dapat dibatalkan.
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className={dialogFooterClassName}>
            <Button type="button" variant="outline" className="h-11 rounded-xl" onClick={() => setToDelete(null)}>
              Batal
            </Button>
            <Button
              type="button"
              className="h-11 gap-2 rounded-xl bg-danger text-white hover:bg-danger/90"
              onClick={confirmDelete}
              disabled={isPending}
            >
              {isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Trash2 className="h-4 w-4" aria-hidden="true" />}
              {toDelete?.isLinkedMember ? "Ya, lepas" : "Ya, hapus"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminPage>
  );
}

type FinishFn = (res: UserActionResult, onSuccess?: () => void) => void;

function RoleChoice({
  value,
  onChange,
  disabled,
  roles = USER_ROLES,
}: {
  value: UserRole;
  onChange: (role: UserRole) => void;
  disabled?: boolean;
  roles?: readonly UserRole[];
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Peran"
      className={cn("grid gap-2", roles.length <= 2 ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-4")}
    >
      {roles.map((r) => (
        <Button
          key={r}
          type="button"
          role="radio"
          aria-checked={value === r}
          disabled={disabled}
          variant={value === r ? "default" : "outline"}
          size="lg"
          onClick={() => onChange(r)}
          className={cn(
            "px-2 py-1.5 text-sm leading-tight font-semibold",
            value !== r && "text-ink hover:border-ring hover:bg-background"
          )}
        >
          {ROLE_LABEL[r]}
        </Button>
      ))}
    </div>
  );
}

function PasswordField({
  id,
  value,
  onChange,
  optional,
  regionalDefault = false,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  optional?: boolean;
  regionalDefault?: boolean;
}) {
  const [shown, setShown] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success("Kata sandi disalin.");
    } catch {
      toast.error("Tidak dapat menyalin. Salin manual.");
    }
  };
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-xs font-semibold text-primary">
        {regionalDefault ? "Kata sandi khusus (opsional)" : optional ? "Kata sandi baru (opsional)" : "Kata sandi"}
      </Label>
      <div className="flex gap-2">
        <Input
          id={id}
          type={shown ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete="new-password"
          placeholder={regionalDefault ? "Kosongkan untuk memakai kata sandi Rapat Kerja" : optional ? "Kosongkan bila tidak diubah" : "Minimal 8 karakter"}
          className="h-11 rounded-xl border-line font-mono text-sm focus-visible:ring-ring"
        />
        <Button type="button" variant="outline" size="icon" className="size-11 shrink-0 rounded-xl" onClick={() => setShown((s) => !s)} aria-label={shown ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}>
          {shown ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
        </Button>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" className="h-9 gap-1.5 rounded-lg text-xs" onClick={() => { onChange(generatePassword()); setShown(true); }}>
          <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
          Buat acak
        </Button>
        <Button type="button" variant="outline" className="h-9 gap-1.5 rounded-lg text-xs" onClick={copy} disabled={!value}>
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          Salin
        </Button>
      </div>
    </div>
  );
}

type ProfileField = (typeof ADMIN_PROFILE_FIELDS)[number];
/** Nilai form profil (semua string; rencana_kedatangan dalam format datetime-local WIB). */
type ProfileDraft = Record<ProfileField, string>;

function profileToDraft(profile: UserProfile | null | undefined): ProfileDraft {
  return Object.fromEntries(
    ADMIN_PROFILE_FIELDS.map((f) => [
      f,
      f === "rencana_kedatangan" ? isoToWibLocal(profile?.[f]) : (profile?.[f] ?? ""),
    ])
  ) as ProfileDraft;
}

/** Field yang nilainya berbeda dari `base` (untuk create: base kosong -> hanya field yang diisi). */
function profileChanges(draft: ProfileDraft, base: ProfileDraft): Partial<AdminProfileInput> {
  return Object.fromEntries(
    ADMIN_PROFILE_FIELDS.filter((f) => draft[f].trim() !== base[f].trim()).map((f) => [f, draft[f]])
  ) as Partial<AdminProfileInput>;
}

const EMPTY_DRAFT = profileToDraft(null);
const dialogClassName = "max-h-[90svh] overflow-y-auto rounded-2xl p-4 sm:max-w-2xl sm:p-6";
/** Footer menyatu dengan isi dialog; tombol penuh di mobile (Simpan di atas), lebar alami mulai sm. */
const dialogFooterClassName = "mx-0 mb-0 rounded-none border-0 bg-transparent p-0 pt-2 *:[button]:w-full sm:*:[button]:w-auto";
const fieldInputClassName = "h-11 rounded-xl border-line focus-visible:ring-ring";

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="border-b border-line pb-1.5 text-xs font-bold tracking-wide text-ink-muted uppercase">{children}</h3>;
}

function ProfileFields({
  idPrefix,
  value,
  onChange,
  disabled,
  isDaerah = false,
}: {
  idPrefix: string;
  value: ProfileDraft;
  onChange: (next: ProfileDraft) => void;
  disabled?: boolean;
  /** Akun daerah: tanpa ukuran baju & rencana kedatangan. */
  isDaerah?: boolean;
}) {
  const set = (field: ProfileField) => (v: string) => onChange({ ...value, [field]: v });
  const text = (field: ProfileField, label: string, props: React.ComponentProps<typeof Input> = {}) => (
    <div className="space-y-1.5">
      <Label htmlFor={`${idPrefix}-${field}`} className="text-xs font-semibold text-primary">{label}</Label>
      <Input
        id={`${idPrefix}-${field}`}
        value={value[field]}
        onChange={(e) => set(field)(e.target.value)}
        maxLength={100}
        disabled={disabled}
        className={fieldInputClassName}
        {...props}
      />
    </div>
  );
  const arrival = formatArrival(wibLocalToIso(value.rencana_kedatangan));

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {text("nama", "Nama lengkap (beserta gelar)")}
        {text("perwakilan_daerah", "Perwakilan Daerah")}
        {text("jabatan", "Jabatan")}
        {text("kategori", "Kategori", { placeholder: "mis. daerah / pusat" })}
        {!isDaerah && (
          <div className="space-y-1.5">
            <Label htmlFor={`${idPrefix}-ukuran_baju`} className="text-xs font-semibold text-primary">Ukuran Baju</Label>
            <Select
              items={[{ value: "__none__", label: "Belum diisi" }, ...UKURAN_BAJU.map((s) => ({ value: s, label: s }))]}
              value={value.ukuran_baju || "__none__"}
              onValueChange={(val) => set("ukuran_baju")(val && val !== "__none__" ? val : "")}
              disabled={disabled}
            >
              <SelectTrigger id={`${idPrefix}-ukuran_baju`} size="lg" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="w-(--anchor-width)">
                <SelectItem value="__none__">Belum diisi</SelectItem>
                {UKURAN_BAJU.map((size) => (
                  <SelectItem key={size} value={size}>{size}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        {text("no_whatsapp", "No WhatsApp", { type: "tel", inputMode: "tel", placeholder: "081234567890", maxLength: 20 })}
        {!isDaerah && <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-rencana_kedatangan`} className="text-xs font-semibold text-primary">Rencana Kedatangan (WIB)</Label>
          <Input
            id={`${idPrefix}-rencana_kedatangan`}
            type="datetime-local"
            value={value.rencana_kedatangan}
            onChange={(e) => set("rencana_kedatangan")(e.target.value)}
            disabled={disabled}
            className={fieldInputClassName}
          />
          {arrival && <p className="text-[11px] text-ink-muted">{arrival}</p>}
        </div>}
      </div>
    </div>
  );
}

function CreateUserDialog({
  open,
  onClose,
  finish,
  isSuperAdmin,
  isAllScope,
  activeTenant,
  tenants,
}: {
  open: boolean;
  onClose: () => void;
  finish: FinishFn;
  isSuperAdmin: boolean;
  isAllScope: boolean;
  activeTenant: TenantInfo | null;
  tenants: TenantInfo[];
}) {
  const defaultTenantId = activeTenant?.id ?? tenants[0]?.id ?? "";
  const [selectedTenantId, setSelectedTenantId] = useState(defaultTenantId);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>(DEFAULT_ROLE);
  const initialRegionDraft = (): ProfileDraft => ({
    ...EMPTY_DRAFT,
    perwakilan_daerah: activeTenant && !activeTenant.isPusat ? activeTenant.nama : "",
  });
  const [profile, setProfile] = useState<ProfileDraft>(initialRegionDraft);
  const [linkQuery, setLinkQuery] = useState("");
  const [linkResults, setLinkResults] = useState<LinkableUserCandidate[]>([]);
  const [linkSearching, setLinkSearching] = useState(false);
  const [linkedCandidate, setLinkedCandidate] = useState<LinkableUserCandidate | null>(null);
  const [isPending, startTransition] = useTransition();

  const targetTenant = isAllScope
    ? tenants.find((t) => t.id === selectedTenantId) ?? activeTenant ?? tenants[0] ?? null
    : activeTenant;
  const roles = allowedRolesForTenant(targetTenant?.isPusat ?? true);

  const trimmedLinkQuery = linkQuery.trim();
  const visibleLinkResults =
    open && targetTenant && trimmedLinkQuery.length >= 2 && !linkedCandidate ? linkResults : [];
  const isLinkSearching =
    open && targetTenant && trimmedLinkQuery.length >= 2 && !linkedCandidate ? linkSearching : false;

  useEffect(() => {
    if (!open || !targetTenant || trimmedLinkQuery.length < 2 || linkedCandidate) {
      return;
    }
    let alive = true;
    const timer = window.setTimeout(async () => {
      setLinkSearching(true);
      try {
        const res = await searchLinkableUsersAction(trimmedLinkQuery, targetTenant.id);
        if (alive && res.success) setLinkResults(res.users);
      } finally {
        if (alive) setLinkSearching(false);
      }
    }, 300);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [open, trimmedLinkQuery, targetTenant, linkedCandidate]);

  const reset = () => {
    setSelectedTenantId(defaultTenantId);
    setEmail("");
    setPassword("");
    setRole(DEFAULT_ROLE);
    setProfile(initialRegionDraft());
    setLinkQuery("");
    setLinkResults([]);
    setLinkedCandidate(null);
  };
  const close = () => {
    reset();
    onClose();
  };

  const selectCandidate = (candidate: LinkableUserCandidate) => {
    setLinkedCandidate(candidate);
    setEmail(candidate.email);
    setPassword("");
    setLinkQuery("");
    setLinkResults([]);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await createUserAction(
        {
          email,
          password: linkedCandidate ? "" : password,
          role: roles.includes(role) ? role : DEFAULT_ROLE,
          ...(isSuperAdmin && targetTenant ? { tenantId: targetTenant.id } : {}),
        },
        linkedCandidate ? undefined : profileChanges(profile, EMPTY_DRAFT)
      );
      finish(res, close);
    });
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent className={dialogClassName}>
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle className="font-heading text-lg font-bold text-primary">
              {linkedCandidate ? "Tautkan Akun ke " : "Tambah User "}
              {targetTenant && (linkedCandidate || !isAllScope)
                ? linkedCandidate
                  ? targetTenant.nama
                  : `(${targetTenant.nama})`
                : ""}
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed text-ink-muted">
              Buat akun baru atau tautkan akun yang sudah terdaftar di BMH Pusat / daerah lain.
              Jika email yang dimasukkan sudah ada di sistem, akun akan otomatis ditautkan tanpa mengubah kata sandi lama.
            </DialogDescription>
          </DialogHeader>

          {isSuperAdmin && isAllScope && tenants.length > 0 && (
            <div className="space-y-1.5">
              <Label htmlFor="new-user-tenant" className="text-xs font-semibold text-primary">Wilayah</Label>
              <Select
                items={tenants.map((t) => ({ value: t.id, label: `${t.nama}${!t.isActive ? " (Nonaktif)" : ""}` }))}
                value={targetTenant?.id ?? ""}
                onValueChange={(nextId) => {
                  if (!nextId) return;
                  setSelectedTenantId(nextId);
                  setLinkedCandidate(null);
                  setLinkResults([]);
                  const nextTenant = tenants.find((t) => t.id === nextId);
                  if (nextTenant && !nextTenant.isPusat) {
                    if (role !== "admin" && role !== "peserta") setRole(DEFAULT_ROLE);
                    setProfile((prev) => ({ ...prev, perwakilan_daerah: nextTenant.nama }));
                  }
                }}
              >
                <SelectTrigger id="new-user-tenant" size="lg" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="w-(--anchor-width)">
                  {tenants.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.nama}{!t.isActive ? " (Nonaktif)" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Pencarian akun yang sudah ada */}
          <div className="space-y-2 rounded-2xl border border-line bg-surface/60 p-3.5">
            <Label htmlFor="link-user-search" className="flex items-center gap-1.5 text-xs font-semibold text-primary">
              <Link2 className="size-3.5 text-brand-green-text" aria-hidden="true" />
              Cari akun yang sudah ada (Nasional / daerah lain)
            </Label>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
              <Input
                id="link-user-search"
                value={linkQuery}
                onChange={(e) => {
                  const next = e.target.value;
                  setLinkQuery(next);
                  if (linkedCandidate) setLinkedCandidate(null);
                  if (next.trim().length < 2) {
                    setLinkResults([]);
                    setLinkSearching(false);
                  }
                }}
                placeholder="Ketik nama atau email akun yang sudah terdaftar…"
                autoComplete="off"
                className="h-10 rounded-xl border-line bg-white pl-9 text-xs focus-visible:ring-ring"
              />
              {isLinkSearching && (
                <Loader2 className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-ink-muted" aria-hidden="true" />
              )}
            </div>
            {visibleLinkResults.length > 0 && (
              <ul className="max-h-44 divide-y divide-line overflow-y-auto rounded-xl border border-line bg-white">
                {visibleLinkResults.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => selectCandidate(c)}
                      className="flex w-full cursor-pointer items-center justify-between gap-3 px-3 py-2 text-left text-xs transition-colors hover:bg-secondary/70"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold text-primary">
                          {c.nama ?? c.email}
                        </span>
                        <span className="block truncate text-[11px] text-ink-muted">
                          {c.email}{c.perwakilanDaerah ? ` · ${c.perwakilanDaerah}` : ""}
                        </span>
                      </span>
                      <span className="shrink-0 rounded-full border border-brand-gold/40 bg-gold-50 px-2 py-0.5 text-[10px] font-semibold text-brand-gold-text">
                        {c.originTenantName}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {trimmedLinkQuery.length >= 2 && !isLinkSearching && visibleLinkResults.length === 0 && !linkedCandidate && (
              <p className="text-[11px] text-ink-muted">
                Tidak ditemukan akun lain yang cocok. Isi form di bawah untuk membuat akun baru.
              </p>
            )}
          </div>

          {linkedCandidate && (
            <div className="flex items-start justify-between gap-3 rounded-2xl border border-brand-green/30 bg-green-100/50 p-3.5 text-xs text-brand-green-deep">
              <div className="space-y-0.5">
                <p className="font-semibold">
                  Mode Tautkan Akun · {linkedCandidate.nama ?? linkedCandidate.email}
                </p>
                <p className="text-[11px] leading-relaxed">
                  Akun dari <strong>{linkedCandidate.originTenantName}</strong> akan ditautkan ke{" "}
                  <strong>{targetTenant?.nama ?? "wilayah ini"}</strong>. Kata sandi lama &amp; data profil asal tetap berlaku.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 shrink-0 rounded-lg border-brand-green/30 bg-white text-[11px]"
                onClick={() => {
                  setLinkedCandidate(null);
                  setEmail("");
                }}
              >
                Ganti
              </Button>
            </div>
          )}

          <SectionTitle>Akun</SectionTitle>
          <div className="grid gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="new-user-email" className="text-xs font-semibold text-primary">Email</Label>
              <Input
                id="new-user-email"
                type="email"
                value={email}
                onChange={(e) => {
                  const v = e.target.value;
                  setEmail(v);
                  if (linkedCandidate && v.trim().toLowerCase() !== linkedCandidate.email.toLowerCase()) {
                    setLinkedCandidate(null);
                  }
                }}
                autoComplete="off"
                placeholder="nama@bmh.or.id"
                required
                className={fieldInputClassName}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-primary">Peran di {targetTenant?.nama ?? "wilayah ini"}</Label>
              <RoleChoice value={roles.includes(role) ? role : DEFAULT_ROLE} onChange={setRole} roles={roles} />
            </div>
          </div>

          {!linkedCandidate && (
            <>
              <PasswordField
                id="new-user-password"
                value={password}
                onChange={setPassword}
                regionalDefault={targetTenant?.isPusat === false && role === "peserta"}
              />
              <SectionTitle>Data Profil</SectionTitle>
              <ProfileFields idPrefix="new-user" value={profile} onChange={setProfile} disabled={isPending} isDaerah={targetTenant?.isPusat === false} />
            </>
          )}

          <DialogFooter className={dialogFooterClassName}>
            <Button type="button" variant="outline" className="h-11 rounded-xl" onClick={close}>Batal</Button>
            <Button type="submit" className="h-11 gap-2 rounded-xl bg-primary text-primary-foreground hover:bg-brand-green-night" disabled={isPending}>
              {isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {linkedCandidate ? "Tautkan Akun" : "Buat akun"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EditUserDialog({
  user,
  isSelf,
  isSuperAdmin,
  onClose,
  finish,
  tenants,
  activeTenant,
}: {
  user: UserRow | null;
  isSelf: boolean;
  isSuperAdmin: boolean;
  onClose: () => void;
  finish: FinishFn;
  tenants: TenantInfo[];
  activeTenant: TenantInfo | null;
}) {
  const [email, setEmail] = useState(user?.email ?? "");
  const [role, setRole] = useState<UserRole>(user?.role ?? DEFAULT_ROLE);
  const [password, setPassword] = useState("");
  const [initialProfile] = useState(() => profileToDraft(user?.profile));
  const [profile, setProfile] = useState<ProfileDraft>(initialProfile);
  const [isPending, startTransition] = useTransition();

  const userTenant =
    (user?.tenantId ? tenants.find((t) => t.id === user.tenantId) : undefined) ?? activeTenant;
  const roles = allowedRolesForTenant(userTenant?.isPusat ?? true);
  const lockGlobalFields = Boolean(user?.isLinkedMember && !isSuperAdmin);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const changes: { email?: string; role?: UserRole; password?: string } = {};
    if (!lockGlobalFields && email.trim().toLowerCase() !== user.email) changes.email = email;
    if (role !== user.role) changes.role = role;
    if (!lockGlobalFields && password) changes.password = password;
    const profileDiff = lockGlobalFields ? {} : profileChanges(profile, initialProfile);
    if (Object.keys(changes).length === 0 && Object.keys(profileDiff).length === 0) {
      toast.info("Tidak ada perubahan.");
      return;
    }
    startTransition(async () => {
      const res = await updateUserAction(user.id, changes, profileDiff, activeTenant?.id);
      finish(res, onClose);
    });
  };

  return (
    <Dialog open={Boolean(user)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className={dialogClassName}>
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle className="font-heading text-lg font-bold text-primary">Edit pengguna</DialogTitle>
            <DialogDescription className="text-xs leading-relaxed text-ink-muted">
              {lockGlobalFields
                ? `Akun ini berasal dari ${user?.primaryTenantNama ?? "wilayah lain"}. Anda hanya dapat mengubah perannya di ${userTenant?.nama ?? "wilayah ini"}.`
                : "Ubah akun dan data profil. Kosongkan kata sandi bila tidak ingin mengubahnya; kosongkan field profil untuk menghapus isinya."}
            </DialogDescription>
          </DialogHeader>
          {lockGlobalFields && (
            <div className="rounded-xl border border-brand-gold/40 bg-gold-50 p-3 text-xs leading-relaxed text-brand-gold-text">
              Email, kata sandi, dan data profil dikelola dari wilayah asal (<strong>{user?.primaryTenantNama ?? "wilayah lain"}</strong>).
            </div>
          )}
          <SectionTitle>Akun</SectionTitle>
          <div className="grid gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="edit-user-email" className="text-xs font-semibold text-primary">Email</Label>
              <Input
                id="edit-user-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={lockGlobalFields}
                className={fieldInputClassName}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-primary">
                Peran {userTenant ? `di ${userTenant.nama}` : ""}
              </Label>
              <RoleChoice value={role} onChange={setRole} disabled={isSelf} roles={roles} />
              {isSelf && <p className="text-[11px] text-ink-muted">Anda tidak dapat mengubah peran akun Anda sendiri.</p>}
            </div>
          </div>
          {!lockGlobalFields && (
            <PasswordField id="edit-user-password" value={password} onChange={setPassword} optional />
          )}
          <SectionTitle>Data Profil</SectionTitle>
          <ProfileFields idPrefix="edit-user" value={profile} onChange={setProfile} disabled={isPending || lockGlobalFields} isDaerah={userTenant?.isPusat === false} />
          <DialogFooter className={dialogFooterClassName}>
            <Button type="button" variant="outline" className="h-11 rounded-xl" onClick={onClose}>Batal</Button>
            <Button type="submit" className="h-11 gap-2 rounded-xl bg-primary text-primary-foreground hover:bg-brand-green-night" disabled={isPending}>
              {isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Simpan
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DetailItem({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={cn("space-y-0.5", wide && "sm:col-span-2")}>
      <dt className="text-[11px] font-semibold text-ink-muted">{label}</dt>
      <dd className="text-sm break-words text-ink">{children}</dd>
    </div>
  );
}

const EMPTY_VALUE = <span className="text-ink-muted">—</span>;

function ProfileDetailDialog({
  user,
  onClose,
  onEdit,
  tenants,
  activeTenant,
}: {
  user: UserRow | null;
  onClose: () => void;
  onEdit: (user: UserRow) => void;
  tenants: TenantInfo[];
  activeTenant?: TenantInfo | null;
}) {
  const userTenant = (user?.tenantId ? tenants.find((t) => t.id === user.tenantId) : undefined) ?? activeTenant;
  const isDaerah = userTenant?.isPusat === false;
  const p = user?.profile;
  const show = (v: string | null | undefined) => (v ? v : EMPTY_VALUE);
  const wa = whatsappLink(p?.no_whatsapp);
  const complete = isProfileComplete(p, { daerah: isDaerah });

  return (
    <Dialog open={Boolean(user)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className={dialogClassName}>
        <DialogHeader>
          <DialogTitle className="font-heading text-lg font-bold text-primary">Detail Profil</DialogTitle>
          <DialogDescription className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
            <span className="break-all">{user?.email}</span>
            <span
              className={cn(
                "inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                complete ? "border-brand-green/30 bg-secondary text-brand-green-deep" : "border-brand-gold/40 bg-gold-100 text-brand-gold-text"
              )}
            >
              {complete ? "Profil lengkap" : "Profil belum lengkap"}
            </span>
          </DialogDescription>
        </DialogHeader>
        {user && p && (
          <div className="space-y-5">
            <section className="space-y-3">
              <SectionTitle>Akun</SectionTitle>
              <dl className="grid gap-3 sm:grid-cols-2">
                <DetailItem label="Email">{user.email}</DetailItem>
                <DetailItem label="Peran">{ROLE_LABEL[user.role]}</DetailItem>
                <DetailItem label="Status">{user.banned ? "Nonaktif" : "Aktif"}</DetailItem>
                <DetailItem label="Terakhir masuk">{formatUserDate(user.lastSignInAt)}</DetailItem>
                <DetailItem label="Dibuat">{formatUserDate(user.createdAt)}</DetailItem>
                <DetailItem label="Profil diperbarui">{p.updated_at ? formatUserDate(p.updated_at) : EMPTY_VALUE}</DetailItem>
              </dl>
            </section>
            {user.memberships && user.memberships.length > 0 && (
              <section className="space-y-3">
                <SectionTitle>Keanggotaan Wilayah ({user.memberships.length})</SectionTitle>
                <ul className="flex flex-wrap gap-2">
                  {user.memberships.map((m) => (
                    <li
                      key={m.tenantId}
                      className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-xs"
                    >
                      <span className="font-semibold text-primary">{m.tenantNama}</span>
                      <span className="text-ink-muted">· {ROLE_LABEL[m.role]}</span>
                      {user.primaryTenantId === m.tenantId && (
                        <span className="rounded-full bg-gold-50 px-1.5 py-0.5 text-[10px] font-semibold text-brand-gold-text">
                          Asal
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <section className="space-y-3">
              <SectionTitle>Data Profil</SectionTitle>
              <dl className="grid gap-3 sm:grid-cols-2">
                <DetailItem label="Nama lengkap" wide>{show(p.nama)}</DetailItem>
                <DetailItem label="Perwakilan Daerah">{show(p.perwakilan_daerah)}</DetailItem>
                <DetailItem label="Jabatan">{show(p.jabatan)}</DetailItem>
                <DetailItem label="Kategori">{show(p.kategori)}</DetailItem>
                {!isDaerah && <DetailItem label="Ukuran Baju">{show(p.ukuran_baju)}</DetailItem>}
                <DetailItem label="No WhatsApp">
                  {p.no_whatsapp && wa ? (
                    <a href={wa} target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline-offset-2 hover:underline">
                      {p.no_whatsapp}
                    </a>
                  ) : (
                    EMPTY_VALUE
                  )}
                </DetailItem>
                {!isDaerah && <DetailItem label="Rencana Kedatangan">{formatArrival(p.rencana_kedatangan) ?? EMPTY_VALUE}</DetailItem>}
              </dl>
            </section>
            <section className="space-y-3">
              <SectionTitle>Teknis</SectionTitle>
              <dl className="grid gap-3 sm:grid-cols-2">
                <DetailItem label="ID pengguna"><span className="font-mono text-xs break-all">{user.id}</span></DetailItem>
                <DetailItem label="ID tamu lama">
                  {p.legacy_guest_id ? <span className="font-mono text-xs break-all">{p.legacy_guest_id}</span> : EMPTY_VALUE}
                </DetailItem>
              </dl>
            </section>
          </div>
        )}
        <DialogFooter className={dialogFooterClassName}>
          <Button type="button" variant="outline" className="h-11 rounded-xl" onClick={onClose}>Tutup</Button>
          {user && (
            <Button
              type="button"
              className="h-11 gap-2 rounded-xl bg-primary text-primary-foreground hover:bg-brand-green-night"
              onClick={() => onEdit(user)}
            >
              <Pencil className="h-4 w-4" aria-hidden="true" />
              Edit
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ImportUsersDialog({
  open,
  onClose,
  onImported,
  isSuperAdmin,
  isAllScope,
  activeTenant,
  tenants,
}: {
  open: boolean;
  onClose: () => void;
  onImported: () => void;
  isSuperAdmin: boolean;
  isAllScope: boolean;
  activeTenant: TenantInfo | null;
  tenants: TenantInfo[];
}) {
  const [file, setFile] = useState<File | null>(null);
  const [targetTenantId, setTargetTenantId] = useState(activeTenant?.id ?? tenants[0]?.id ?? "");
  const [result, setResult] = useState<ImportUsersResult | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [isPending, startTransition] = useTransition();

  const close = () => {
    if (isPending) return;
    setFile(null);
    setResult(null);
    onClose();
  };

  const resolvedTenant = isAllScope
    ? tenants.find((t) => t.id === targetTenantId) ?? activeTenant ?? tenants[0] ?? null
    : activeTenant;

  const downloadTemplate = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      const endpoint = resolvedTenant
        ? `${IMPORT_TEMPLATE_ENDPOINT}?tenantId=${encodeURIComponent(resolvedTenant.id)}`
        : IMPORT_TEMPLATE_ENDPOINT;
      await downloadFromEndpoint(endpoint, "template-import-user-bmh.xlsx");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengunduh template.");
    } finally {
      setDownloading(false);
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    const data = new FormData();
    data.set("file", file);
    if (isSuperAdmin && resolvedTenant) data.set("tenantId", resolvedTenant.id);
    startTransition(async () => {
      const res = await importUsersAction(data, isSuperAdmin ? resolvedTenant?.id : undefined);
      if (!res.success) {
        toast.error(res.error ?? "Gagal mengimpor.");
        return;
      }
      setResult(res);
      if (res.created > 0 || res.linked > 0) {
        const parts: string[] = [];
        if (res.created > 0) parts.push(`${res.created} akun baru dibuat`);
        if (res.linked > 0) parts.push(`${res.linked} akun ditautkan`);
        toast.success(`${parts.join(", ")}.`);
        onImported();
      }
      if (res.failed.length > 0) toast.error(`${res.failed.length} baris gagal diimpor.`);
    });
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent className={dialogClassName}>
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle className="font-heading text-lg font-bold text-primary">
              Import User dari Excel {resolvedTenant ? `(${resolvedTenant.nama})` : ""}
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed text-ink-muted">
              Unduh template, isi satu pengguna per baris, lalu unggah file .xlsx.{" "}
              {resolvedTenant?.isPusat === false
                ? "Email wajib. Kosongkan Password peserta untuk memakai kata sandi bawaan Rapat Kerja. Password admin wajib diisi."
                : "Email dan Password wajib diisi."}{" "}
              Email yang sudah terdaftar di wilayah lain akan otomatis ditautkan tanpa mengubah kata sandi lama. Baris yang gagal tidak membatalkan baris lain.
            </DialogDescription>
          </DialogHeader>
          {isSuperAdmin && isAllScope && tenants.length > 0 && (
            <div className="space-y-1.5">
              <Label htmlFor="import-user-tenant" className="text-xs font-semibold text-primary">Wilayah Tujuan</Label>
              <Select
                items={tenants.map((t) => ({ value: t.id, label: t.nama }))}
                value={resolvedTenant?.id ?? ""}
                onValueChange={(v) => v && setTargetTenantId(v)}
              >
                <SelectTrigger id="import-user-tenant" size="lg" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="w-(--anchor-width)">
                  {tenants.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.nama}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <Button
            type="button"
            variant="outline"
            onClick={downloadTemplate}
            disabled={downloading}
            className="h-11 gap-2 rounded-xl border-line bg-white px-4 text-sm font-semibold text-primary hover:bg-secondary"
          >
            {downloading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Download className="h-4 w-4" aria-hidden="true" />}
            Unduh Template
          </Button>
          <div className="space-y-1.5">
            <Label htmlFor="import-user-file" className="text-xs font-semibold text-primary">File Excel (.xlsx)</Label>
            <Input
              id="import-user-file"
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null);
                setResult(null);
              }}
              disabled={isPending}
              className={fieldInputClassName}
            />
          </div>
          {result && (
            <div className="space-y-2 rounded-2xl border border-line p-3 text-xs" aria-live="polite">
              <p className="font-semibold text-primary">
                {result.created} dibuat baru, {result.linked} ditautkan, {result.failed.length} gagal.
              </p>
              {result.failed.length > 0 && (
                <div className="max-h-60 overflow-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-14">Baris</TableHead>
                        <TableHead>Email</TableHead>
                        <TableHead>Alasan</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {result.failed.map((f) => (
                        <TableRow key={f.row}>
                          <TableCell className="tabular-nums">{f.row}</TableCell>
                          <TableCell className="break-all">{f.email || "-"}</TableCell>
                          <TableCell className="whitespace-normal text-danger">{f.error}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </div>
          )}
          <DialogFooter className={dialogFooterClassName}>
            <Button type="button" variant="outline" className="h-11 rounded-xl" onClick={close} disabled={isPending}>Tutup</Button>
            <Button type="submit" className="h-11 gap-2 rounded-xl bg-primary text-primary-foreground hover:bg-brand-green-night" disabled={!file || isPending}>
              {isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Import
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
