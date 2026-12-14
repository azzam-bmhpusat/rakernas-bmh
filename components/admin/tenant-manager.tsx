"use client";

import { AdminPage } from "@/components/motion/admin-motion";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowRightLeft,
  Building2,
  Copy,
  ExternalLink,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Power,
  Search,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PasswordInput } from "@/components/ui/password-input";
import {
  createTenantAction,
  deleteTenantAction,
  setTenantActiveAction,
  switchAdminTenantAction,
  updateTenantAction,
} from "@/app/(admin)/kelola-daerah/actions";
import { createUserAction } from "@/app/(admin)/manajemen-user/actions";
import {
  normalizeTenantSlug,
  tenantDisplayPath,
  tenantHomePath,
  type TenantInfo,
} from "@/lib/tenant";
import { generatePassword } from "@/lib/user-schema";

export interface TenantStatRow extends TenantInfo {
  adminCount: number;
  pesertaCount: number;
  sessionCount: number;
  activeSessionCount: number;
  attendanceCount: number;
}

interface TenantManagerProps {
  tenants: TenantStatRow[];
  activeTenantSlug: string | null;
}

export function TenantManager({ tenants, activeTenantSlug }: TenantManagerProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");

  // Modal Tambah / Edit Daerah
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<TenantStatRow | null>(null);
  const [nama, setNama] = useState("");
  const [slug, setSlug] = useState("");
  const [slugManual, setSlugManual] = useState(false);
  const [kota, setKota] = useState("");

  // Modal Tambah Admin Daerah
  const [adminModalTenant, setAdminModalTenant] = useState<TenantStatRow | null>(null);
  const [adminNama, setAdminNama] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tenants.filter((t) => {
      if (statusFilter === "active" && !t.isActive) return false;
      if (statusFilter === "inactive" && t.isActive) return false;
      if (!q) return true;
      return (
        t.nama.toLowerCase().includes(q) ||
        t.slug.toLowerCase().includes(q) ||
        (t.kota ?? "").toLowerCase().includes(q)
      );
    });
  }, [tenants, query, statusFilter]);

  const openCreate = () => {
    setEditing(null);
    setNama("");
    setSlug("");
    setSlugManual(false);
    setKota("");
    setFormOpen(true);
  };

  const openEdit = (t: TenantStatRow) => {
    setEditing(t);
    setNama(t.nama);
    setSlug(t.slug);
    setSlugManual(true);
    setKota(t.kota ?? "");
    setFormOpen(true);
  };

  const openAddAdmin = (t: TenantStatRow) => {
    setAdminModalTenant(t);
    setAdminNama(`Admin ${t.nama}`);
    setAdminEmail("");
    setAdminPassword(generatePassword(12));
  };

  const handleSaveTenant = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = editing
        ? await updateTenantAction(editing.id, { nama, slug, kota })
        : await createTenantAction({ nama, slug, kota });
      if (!res.success) {
        toast.error(res.error ?? "Gagal menyimpan daerah.");
        return;
      }
      toast.success(res.message ?? "Daerah tersimpan.");
      setFormOpen(false);
      router.refresh();
    });
  };

  const handleToggleActive = (t: TenantStatRow) => {
    startTransition(async () => {
      const res = await setTenantActiveAction(t.id, !t.isActive);
      if (!res.success) {
        toast.error(res.error ?? "Gagal mengubah status.");
        return;
      }
      toast.success(res.message);
      router.refresh();
    });
  };

  const handleDelete = (t: TenantStatRow) => {
    startTransition(async () => {
      const res = await deleteTenantAction(t.id);
      if (!res.success) {
        toast.error(res.error ?? "Gagal menghapus daerah.");
        return;
      }
      toast.success(res.message);
      router.refresh();
    });
  };

  const handleEnterWorkspace = (t: TenantStatRow) => {
    startTransition(async () => {
      const res = await switchAdminTenantAction(t.slug);
      if (!res.success) {
        toast.error(res.error ?? "Gagal berpindah workspace.");
        return;
      }
      toast.success(`Masuk ke workspace ${t.nama}.`);
      router.push("/dashboard");
      router.refresh();
    });
  };

  const handleCreateAdmin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminModalTenant) return;
    startTransition(async () => {
      const res = await createUserAction(
        {
          email: adminEmail,
          password: adminPassword,
          role: "admin",
          tenantId: adminModalTenant.id,
        },
        {
          nama: adminNama.trim() || `Admin ${adminModalTenant.nama}`,
          perwakilan_daerah: adminModalTenant.nama,
        }
      );
      if (!res.success) {
        toast.error(res.error ?? "Gagal membuat akun admin daerah.");
        return;
      }
      toast.success(`Akun admin ${adminModalTenant.nama} berhasil dibuat!`);
      setAdminModalTenant(null);
      router.refresh();
    });
  };

  const copyUrl = async (path: string, label: string) => {
    try {
      const url = `${window.location.origin}${path}`;
      await navigator.clipboard.writeText(url);
      toast.success(`Tautan ${label} disalin: ${url}`);
    } catch {
      toast.error("Gagal menyalin tautan.");
    }
  };

  const totals = useMemo(() => {
    const regions = tenants.filter((t) => !t.isPusat);
    return {
      totalRegions: regions.length,
      activeRegions: regions.filter((t) => t.isActive).length,
      withAdmin: regions.filter((t) => t.adminCount > 0).length,
      totalPeserta: regions.reduce((n, t) => n + t.pesertaCount, 0),
    };
  }, [tenants]);

  return (
    <AdminPage className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="font-heading text-2xl font-bold text-primary sm:text-3xl">
            Kelola Daerah BMH
          </h1>
          <p className="text-sm text-ink-muted">
            Kelola workspace 37+ daerah, buat akun Admin Daerah, dan pantau statistik tiap wilayah.
          </p>
        </div>
        <Button onClick={openCreate} className="h-11 gap-2 rounded-xl bg-primary px-5 text-white hover:bg-brand-green-deep">
          <Plus className="size-4" />
          Tambah Daerah
        </Button>
      </div>

      {/* Ringkasan */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-line bg-white p-4 shadow-2xs">
          <p className="text-xs text-ink-muted">Total Daerah</p>
          <p className="mt-1 font-heading text-2xl font-bold text-primary tabular-nums">{totals.totalRegions}</p>
        </div>
        <div className="rounded-2xl border border-line bg-white p-4 shadow-2xs">
          <p className="text-xs text-ink-muted">Daerah Aktif</p>
          <p className="mt-1 font-heading text-2xl font-bold text-brand-green-deep tabular-nums">{totals.activeRegions}</p>
        </div>
        <div className="rounded-2xl border border-line bg-white p-4 shadow-2xs">
          <p className="text-xs text-ink-muted">Sudah Punya Admin</p>
          <p className="mt-1 font-heading text-2xl font-bold text-primary tabular-nums">
            {totals.withAdmin}/{totals.totalRegions}
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-white p-4 shadow-2xs">
          <p className="text-xs text-ink-muted">Total Peserta Daerah</p>
          <p className="mt-1 font-heading text-2xl font-bold text-primary tabular-nums">{totals.totalPeserta}</p>
        </div>
      </div>

      {/* Filter & Pencarian */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-muted" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama daerah, slug, atau kota..."
            className="h-11 rounded-xl border-line bg-white pl-10"
          />
        </div>
        <div className="flex items-center gap-1.5 rounded-xl border border-line bg-white p-1">
          {(
            [
              ["all", "Semua"],
              ["active", "Aktif"],
              ["inactive", "Nonaktif"],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setStatusFilter(val)}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                statusFilter === val
                  ? "bg-primary text-white"
                  : "text-ink-muted hover:bg-secondary hover:text-primary"
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Tabel Daerah */}
      <div className="overflow-hidden rounded-3xl border border-line bg-white shadow-sm">
        <Table>
          <TableHeader>
            <TableRow className="bg-secondary/40 hover:bg-secondary/40">
              <TableHead className="font-semibold text-primary">Daerah &amp; URL</TableHead>
              <TableHead className="font-semibold text-primary">Admin</TableHead>
              <TableHead className="font-semibold text-primary">Peserta</TableHead>
              <TableHead className="font-semibold text-primary">Sesi</TableHead>
              <TableHead className="font-semibold text-primary">Absensi</TableHead>
              <TableHead className="font-semibold text-primary">Status</TableHead>
              <TableHead className="text-right font-semibold text-primary">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="py-12 text-center text-sm text-ink-muted">
                  Tidak ada daerah yang cocok dengan pencarian.
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((t) => {
                const isCurrent = activeTenantSlug === t.slug;
                const homeUrl = tenantHomePath(t.slug);
                const displayUrl = tenantDisplayPath(t.slug, "display");
                return (
                  <TableRow key={t.id} className={cn(isCurrent && "bg-secondary/35")}>
                    <TableCell>
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-ink">{t.nama}</span>
                          {t.isPusat && (
                            <Badge className="border-brand-gold/40 bg-gold-100 text-[10px] font-semibold text-brand-gold-text">
                              Pusat
                            </Badge>
                          )}
                          {isCurrent && (
                            <Badge className="border-brand-green/30 bg-green-100 text-[10px] font-semibold text-brand-green-deep">
                              Aktif Dipilih
                            </Badge>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                          <a
                            href={homeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-mono text-primary hover:underline"
                          >
                            {homeUrl}
                            <ExternalLink className="size-3" />
                          </a>
                          {t.kota && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="size-3" />
                              {t.kota}
                            </span>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="tabular-nums">
                      <span className={cn("font-semibold", t.adminCount === 0 ? "text-amber-600" : "text-primary")}>
                        {t.adminCount}
                      </span>
                    </TableCell>
                    <TableCell className="tabular-nums">
                      <span className="inline-flex items-center gap-1 text-ink">
                        <Users className="size-3.5 text-ink-muted" />
                        {t.pesertaCount}
                      </span>
                    </TableCell>
                    <TableCell className="tabular-nums text-xs">
                      <span className="font-semibold text-primary">{t.activeSessionCount}</span>
                      <span className="text-ink-muted">/{t.sessionCount}</span>
                    </TableCell>
                    <TableCell className="tabular-nums font-medium text-ink">{t.attendanceCount}</TableCell>
                    <TableCell>
                      {t.isActive ? (
                        <Badge className="border-brand-green/30 bg-green-50 text-[11px] font-semibold text-brand-green-deep">
                          Aktif
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="border-red-200 bg-red-50 text-[11px] font-semibold text-red-600">
                          Nonaktif
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant={isCurrent ? "default" : "outline"}
                          disabled={isPending}
                          onClick={() => handleEnterWorkspace(t)}
                          className="h-8 gap-1.5 rounded-lg text-xs"
                          title="Masuk ke workspace daerah ini"
                        >
                          <ArrowRightLeft className="size-3.5" />
                          Masuk
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={isPending}
                          onClick={() => openAddAdmin(t)}
                          className="h-8 gap-1 rounded-lg text-xs"
                          title="Buat akun admin untuk daerah ini"
                        >
                          <UserPlus className="size-3.5" />
                          <span className="hidden xl:inline">+ Admin</span>
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          disabled={isPending}
                          onClick={() => copyUrl(displayUrl, `Videotron ${t.nama}`)}
                          title={`Salin tautan Videotron (${displayUrl})`}
                        >
                          <Copy className="size-3.5" />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          disabled={isPending}
                          onClick={() => openEdit(t)}
                          title="Edit daerah"
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                        {!t.isPusat && (
                          <>
                            <Button
                              size="icon-sm"
                              variant="ghost"
                              disabled={isPending}
                              onClick={() => handleToggleActive(t)}
                              title={t.isActive ? "Nonaktifkan daerah" : "Aktifkan daerah"}
                            >
                              <Power className={cn("size-3.5", t.isActive ? "text-amber-600" : "text-brand-green-deep")} />
                            </Button>
                            {t.adminCount === 0 && t.pesertaCount === 0 && t.attendanceCount === 0 && (
                              <Button
                                size="icon-sm"
                                variant="ghost"
                                disabled={isPending}
                                onClick={() => handleDelete(t)}
                                title="Hapus daerah kosong"
                              >
                                <Trash2 className="size-3.5 text-danger" />
                              </Button>
                            )}
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Dialog Tambah / Edit Daerah */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-heading text-primary">
              <Building2 className="size-5" />
              {editing ? `Edit ${editing.nama}` : "Tambah Daerah BMH Baru"}
            </DialogTitle>
            <DialogDescription>
              Slug menentukan alamat halaman beranda dan videotron daerah (contoh: <code>/surabaya</code>).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveTenant} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="tenant-nama">Nama Daerah</Label>
              <Input
                id="tenant-nama"
                value={nama}
                onChange={(e) => {
                  const val = e.target.value;
                  setNama(val);
                  if (!editing && !slugManual) {
                    setSlug(normalizeTenantSlug(val.replace(/^bmh\s+/i, "")));
                  }
                }}
                placeholder="Contoh: BMH Surabaya"
                required
                className="h-10 rounded-xl"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tenant-slug">Slug URL</Label>
              <Input
                id="tenant-slug"
                value={slug}
                disabled={editing?.isPusat}
                onChange={(e) => {
                  setSlugManual(true);
                  setSlug(normalizeTenantSlug(e.target.value));
                }}
                placeholder="surabaya"
                required
                className="h-10 rounded-xl font-mono text-sm"
              />
              <p className="text-[11px] text-ink-muted">
                Beranda: <code>/{slug || "..."}</code> &bull; Videotron: <code>/{slug || "..."}/display</code>
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tenant-kota">Kota (Opsional)</Label>
              <Input
                id="tenant-kota"
                value={kota}
                onChange={(e) => setKota(e.target.value)}
                placeholder="Contoh: Surabaya"
                className="h-10 rounded-xl"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)} className="rounded-xl">
                Batal
              </Button>
              <Button type="submit" disabled={isPending} className="rounded-xl bg-primary text-white">
                {isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
                Simpan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Tambah Admin Daerah */}
      <Dialog open={!!adminModalTenant} onOpenChange={(open) => !open && setAdminModalTenant(null)}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-heading text-primary">
              <UserPlus className="size-5" />
              Buat Akun Admin {adminModalTenant?.nama}
            </DialogTitle>
            <DialogDescription>
              Admin daerah ini hanya dapat mengelola peserta, sesi, absensi, dan konten di{" "}
              <strong>{adminModalTenant?.nama}</strong>.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateAdmin} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="admin-nama">Nama Admin</Label>
              <Input
                id="admin-nama"
                value={adminNama}
                onChange={(e) => setAdminNama(e.target.value)}
                required
                className="h-10 rounded-xl"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="admin-email">Email Login</Label>
              <Input
                id="admin-email"
                type="email"
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                placeholder={`admin.${adminModalTenant?.slug ?? "daerah"}@bmh.or.id`}
                required
                className="h-10 rounded-xl"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="admin-pass">Kata Sandi Awal</Label>
              <div className="flex gap-2">
                <PasswordInput
                  id="admin-pass"
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  required
                  minLength={8}
                  className="h-10 flex-1 rounded-xl font-mono text-sm"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setAdminPassword(generatePassword(12))}
                  className="h-10 rounded-xl text-xs"
                >
                  Acak
                </Button>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAdminModalTenant(null)} className="rounded-xl">
                Batal
              </Button>
              <Button type="submit" disabled={isPending} className="rounded-xl bg-primary text-white">
                {isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
                Buat Akun Admin
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AdminPage>
  );
}
