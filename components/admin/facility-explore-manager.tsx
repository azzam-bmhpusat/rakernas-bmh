"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertTriangle,
  Building2,
  Compass,
  ExternalLink,
  ImageIcon,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Save,
  Settings,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ContentFormDialog } from "@/components/admin/content-manager";
import { deleteContent, saveSiteContentSectionSettings } from "@/app/(admin)/kelola-konten/actions";
import {
  contentImageUrl,
  type ExploreRow,
  type FacilityRow,
  type FieldErrors,
  type SiteContentSettings,
} from "@/lib/content/schema";

interface FacilityExploreManagerProps {
  settings: SiteContentSettings;
  facilities: FacilityRow[];
  exploreItems: ExploreRow[];
  venueName: string;
  tenantName: string;
  publicHref: string;
  migrationMissing?: boolean;
}

type ActiveTab = "facility" | "explore";

export function FacilityExploreManager({
  settings,
  facilities,
  exploreItems,
  venueName,
  tenantName,
  publicHref,
  migrationMissing = false,
}: FacilityExploreManagerProps) {
  const router = useRouter();
  const [tab, setTab] = useState<ActiveTab>("facility");
  const [editing, setEditing] = useState<
    | { kind: "facility"; row: FacilityRow | null }
    | { kind: "explore"; row: ExploreRow | null }
    | null
  >(null);
  const [toDelete, setToDelete] = useState<
    | { kind: "facility"; id: number; label: string }
    | { kind: "explore"; id: number; label: string }
    | null
  >(null);

  const [facilityErrors, setFacilityErrors] = useState<FieldErrors>({});
  const [exploreErrors, setExploreErrors] = useState<FieldErrors>({});
  const [isSavingFacility, startFacilityTransition] = useTransition();
  const [isSavingExplore, startExploreTransition] = useTransition();
  const [isDeleting, startDeleteTransition] = useTransition();

  const submitFacilitySettings = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startFacilityTransition(async () => {
      const res = await saveSiteContentSectionSettings("facility", fd);
      if (!res.success) {
        setFacilityErrors(res.fieldErrors ?? {});
        toast.error(res.error);
        return;
      }
      setFacilityErrors({});
      toast.success("Judul bagian fasilitas disimpan.");
      router.refresh();
    });
  };

  const submitExploreSettings = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startExploreTransition(async () => {
      const res = await saveSiteContentSectionSettings("explore", fd);
      if (!res.success) {
        setExploreErrors(res.fieldErrors ?? {});
        toast.error(res.error);
        return;
      }
      setExploreErrors({});
      toast.success("Pengaturan Jelajah Sekitar disimpan.");
      router.refresh();
    });
  };

  const confirmDelete = () => {
    if (!toDelete) return;
    startDeleteTransition(async () => {
      const res = await deleteContent(toDelete.kind, toDelete.id);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(`${toDelete.label} dihapus.`);
      setToDelete(null);
      router.refresh();
    });
  };

  return (
    <section className="space-y-5">
      <header className="flex flex-col gap-3.5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="text-[11px] font-bold tracking-wider text-brand-green-text uppercase">
            Kelola Konten • {tenantName}
          </p>
          <h1 className="font-heading text-2xl font-bold text-primary sm:text-[28px]">
            Fasilitas &amp; Jelajah Sekitar
          </h1>
          <p className="hidden text-sm text-ink-muted sm:block">
            Ubah judul dan galeri fasilitas (hotel/gedung/villa) serta daftar tempat jelajah sekitar lokasi.
          </p>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5">
          <Link
            href={publicHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-line bg-white px-3.5 text-xs font-semibold text-primary shadow-2xs transition-colors hover:bg-secondary sm:h-[42px] sm:px-4 sm:text-sm"
          >
            <span className="hidden sm:inline">Halaman Publik</span>
            <ExternalLink className="size-4 text-brand-green-text" aria-hidden="true" />
          </Link>
          <Button
            type="button"
            disabled={migrationMissing}
            className="h-10 flex-1 gap-2 rounded-xl px-4 text-sm font-semibold shadow-2xs sm:h-[42px] sm:flex-initial sm:px-5"
            onClick={() => setEditing({ kind: tab, row: null })}
          >
            <Plus className="size-4" aria-hidden="true" />
            {tab === "facility" ? "Tambah Fasilitas" : "Tambah Tempat"}
          </Button>
        </div>
      </header>

      {/* Strip Info Venue Aktif + Tautan Cepat Pengaturan */}
      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-green-100/60 text-brand-green-text">
            <Building2 className="size-5" aria-hidden="true" />
          </span>
          <div className="space-y-0.5">
            <p className="text-xs font-medium text-ink-muted">Lokasi / Hotel Aktif Saat Ini</p>
            <p className="font-heading text-sm font-bold text-primary sm:text-base">{venueName}</p>
          </div>
        </div>
        <Link
          href="/pengaturan"
          className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 text-xs font-semibold text-primary transition-colors hover:bg-secondary"
        >
          <Settings className="size-3.5 text-brand-green-text" aria-hidden="true" />
          Ubah Nama &amp; Peta Lokasi
        </Link>
      </div>

      {migrationMissing && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-brand-gold/40 bg-gold-50 p-4 text-sm text-brand-gold-text"
        >
          <AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-semibold">Migrasi database 0039 belum dijalankan.</p>
            <p className="text-xs leading-relaxed">
              Saat ini sistem menampilkan data bawaan (read-only). Jalankan file{" "}
              <code className="rounded bg-white/70 px-1.5 py-0.5 font-mono text-[11px]">
                supabase/migrations/0039_dresscode_fasilitas_jelajah.sql
              </code>{" "}
              di Supabase SQL Editor agar perubahan dapat disimpan ke database.
            </p>
          </div>
        </div>
      )}

      {/* Segmented Tabs */}
      <div
        role="tablist"
        aria-label="Pilih bagian Fasilitas atau Jelajah Sekitar"
        className="inline-flex w-full rounded-xl border border-line bg-white p-1 shadow-2xs sm:w-auto"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === "facility"}
          onClick={() => setTab("facility")}
          className={
            tab === "facility"
              ? "flex flex-1 items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white shadow-2xs sm:flex-initial sm:text-sm"
              : "flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-medium text-ink-muted hover:text-primary sm:flex-initial sm:text-sm"
          }
        >
          <ImageIcon className="size-4" aria-hidden="true" />
          Fasilitas ({facilities.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "explore"}
          onClick={() => setTab("explore")}
          className={
            tab === "explore"
              ? "flex flex-1 items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white shadow-2xs sm:flex-initial sm:text-sm"
              : "flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-medium text-ink-muted hover:text-primary sm:flex-initial sm:text-sm"
          }
        >
          <Compass className="size-4" aria-hidden="true" />
          Jelajah Sekitar ({exploreItems.length})
        </button>
      </div>

      {tab === "facility" ? (
        <div className="space-y-5">
          {/* Form Judul Bagian Fasilitas */}
          <form
            onSubmit={submitFacilitySettings}
            className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4 shadow-2xs sm:flex-row sm:items-end sm:p-5"
            noValidate
          >
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="facility-title" className="text-xs font-semibold text-ink">
                Judul Bagian Fasilitas
              </Label>
              <Input
                id="facility-title"
                name="facilityTitle"
                defaultValue={settings.facilityTitle}
                placeholder="Contoh: Fasilitas Hotel, Fasilitas Gedung, atau Fasilitas Villa"
                className="h-10 rounded-xl border-line"
                aria-invalid={Boolean(facilityErrors.facilityTitle) || undefined}
              />
              {facilityErrors.facilityTitle && (
                <p className="text-xs text-danger">{facilityErrors.facilityTitle}</p>
              )}
            </div>
            <Button
              type="submit"
              disabled={isSavingFacility || migrationMissing}
              className="h-10 gap-2 rounded-xl px-5 font-semibold shadow-2xs sm:shrink-0"
            >
              {isSavingFacility ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="size-4" aria-hidden="true" />
              )}
              Simpan Judul
            </Button>
          </form>

          {/* Grid Kartu Fasilitas */}
          {facilities.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-line bg-white px-6 py-12 text-center shadow-2xs">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-green-100/60 text-brand-green-text">
                <ImageIcon className="size-6" aria-hidden="true" />
              </span>
              <div className="space-y-1">
                <p className="font-heading text-base font-bold text-primary">Belum ada foto fasilitas</p>
                <p className="text-xs text-ink-muted">
                  Tambahkan foto gedung, ruang acara, ruang makan, kamar, atau fasilitas lainnya.
                </p>
              </div>
              {!migrationMissing && (
                <Button
                  type="button"
                  className="mt-1 h-10 gap-2 rounded-xl"
                  onClick={() => setEditing({ kind: "facility", row: null })}
                >
                  <Plus className="size-4" aria-hidden="true" />
                  Tambah Fasilitas
                </Button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {facilities.map((row) => (
                <article
                  key={row.id}
                  className="flex flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-2xs"
                >
                  <div className="relative aspect-[3/4] w-full overflow-hidden bg-surface">
                    <Image
                      src={contentImageUrl(row.image_path)}
                      alt={row.caption}
                      fill
                      sizes="(min-width: 1280px) 25vw, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                      className="object-cover"
                    />
                    <span className="absolute inset-x-0 bottom-0 h-20 bg-linear-to-b from-transparent to-[#04362F]/80" />
                    <div className="absolute inset-x-3 bottom-3 flex items-end justify-between gap-2">
                      <h2 className="font-heading text-sm font-bold text-white">{row.caption}</h2>
                      <span className="shrink-0 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-semibold text-primary">
                        #{row.urutan}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-1 flex-col justify-between gap-3 p-3.5">
                    {(row.description || row.credit) && (
                      <div className="space-y-1 text-xs text-ink-muted">
                        {row.description && <p className="line-clamp-2">{row.description}</p>}
                        {row.credit && <p className="truncate text-[11px] italic">{row.credit}</p>}
                      </div>
                    )}
                    <div className="flex items-center justify-end gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={migrationMissing}
                        className="h-9 flex-1 gap-1.5 rounded-xl border-line bg-white text-xs font-semibold text-primary hover:bg-surface"
                        onClick={() => setEditing({ kind: "facility", row })}
                      >
                        <Pencil className="size-3.5" aria-hidden="true" />
                        Edit
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={migrationMissing}
                        aria-label={`Hapus fasilitas ${row.caption}`}
                        className="h-9 w-9 shrink-0 rounded-xl border-danger/30 bg-white p-0 text-danger hover:bg-danger/10 hover:text-danger"
                        onClick={() => setToDelete({ kind: "facility", id: row.id, label: row.caption })}
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {/* Form Pengaturan Jelajah Sekitar */}
          <form
            onSubmit={submitExploreSettings}
            className="grid gap-4 rounded-2xl border border-line bg-white p-4 shadow-2xs sm:grid-cols-2 sm:p-5"
            noValidate
          >
            <div className="space-y-1.5">
              <Label htmlFor="explore-title" className="text-xs font-semibold text-ink">
                Judul Bagian Jelajah Sekitar
              </Label>
              <Input
                id="explore-title"
                name="exploreTitle"
                defaultValue={settings.exploreTitle}
                placeholder="Contoh: Jelajah Sekitar Blok M"
                className="h-10 rounded-xl border-line"
                aria-invalid={Boolean(exploreErrors.exploreTitle) || undefined}
              />
              {exploreErrors.exploreTitle && (
                <p className="text-xs text-danger">{exploreErrors.exploreTitle}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="explore-subtitle" className="text-xs font-semibold text-ink">
                Subjudul / Wilayah
              </Label>
              <Input
                id="explore-subtitle"
                name="exploreSubtitle"
                defaultValue={settings.exploreSubtitle}
                placeholder="Contoh: Blok M, Jakarta Selatan"
                className="h-10 rounded-xl border-line"
                aria-invalid={Boolean(exploreErrors.exploreSubtitle) || undefined}
              />
              {exploreErrors.exploreSubtitle && (
                <p className="text-xs text-danger">{exploreErrors.exploreSubtitle}</p>
              )}
            </div>

            <div className="flex flex-col justify-between gap-3 sm:col-span-2 sm:flex-row sm:items-center">
              <label
                htmlFor="explore-jam-ramai"
                className="inline-flex cursor-pointer items-center gap-2.5 text-xs font-medium text-ink sm:text-sm"
              >
                <input
                  id="explore-jam-ramai"
                  name="showJamRamai"
                  type="checkbox"
                  defaultChecked={settings.showJamRamai}
                  className="size-4 rounded border-line accent-primary"
                />
                <span>Tampilkan grafik estimasi jam ramai saat tempat dibuka</span>
              </label>
              <Button
                type="submit"
                disabled={isSavingExplore || migrationMissing}
                className="h-10 gap-2 rounded-xl px-5 font-semibold shadow-2xs sm:shrink-0"
              >
                {isSavingExplore ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="size-4" aria-hidden="true" />
                )}
                Simpan Pengaturan
              </Button>
            </div>
          </form>

          {/* Grid Kartu Tempat Jelajah */}
          {exploreItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-line bg-white px-6 py-12 text-center shadow-2xs">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-gold-50 text-brand-gold-text">
                <Compass className="size-6" aria-hidden="true" />
              </span>
              <div className="space-y-1">
                <p className="font-heading text-base font-bold text-primary">
                  Belum ada tempat jelajah sekitar
                </p>
                <p className="text-xs text-ink-muted">
                  Tambahkan rekomendasi masjid, taman, stasiun, atau kuliner di sekitar lokasi kegiatan.
                </p>
              </div>
              {!migrationMissing && (
                <Button
                  type="button"
                  className="mt-1 h-10 gap-2 rounded-xl"
                  onClick={() => setEditing({ kind: "explore", row: null })}
                >
                  <Plus className="size-4" aria-hidden="true" />
                  Tambah Tempat Pertama
                </Button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {exploreItems.map((row) => (
                <article
                  key={row.id}
                  className="flex flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-2xs"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface">
                    <Image
                      src={contentImageUrl(row.image_path)}
                      alt={row.caption}
                      fill
                      sizes="(min-width: 1280px) 33vw, (min-width: 768px) 50vw, 100vw"
                      className="object-cover"
                    />
                    <span className="absolute inset-x-0 bottom-0 h-20 bg-linear-to-b from-transparent to-[#04362F]/80" />
                    <div className="absolute inset-x-3.5 bottom-3 flex items-end justify-between gap-2">
                      <h2 className="font-heading text-base font-bold text-white">{row.caption}</h2>
                      <span className="shrink-0 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-semibold text-primary">
                        #{row.urutan}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                    <div className="space-y-2.5">
                      {row.description && (
                        <p className="line-clamp-3 text-xs leading-relaxed text-ink-muted">
                          {row.description}
                        </p>
                      )}
                      {Array.isArray(row.highlights) && row.highlights.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {row.highlights.slice(0, 4).map((h) => (
                            <span
                              key={h}
                              className="rounded-lg border border-line bg-surface px-2 py-0.5 text-[11px] font-medium text-ink"
                            >
                              {h}
                            </span>
                          ))}
                          {row.highlights.length > 4 && (
                            <span className="rounded-lg bg-green-100/60 px-2 py-0.5 text-[11px] font-semibold text-brand-green-text">
                              +{row.highlights.length - 4} lagi
                            </span>
                          )}
                        </div>
                      )}
                      {row.maps_query && (
                        <p className="flex items-center gap-1.5 truncate text-[11px] text-ink-muted">
                          <MapPin className="size-3.5 shrink-0 text-brand-green-text" aria-hidden="true" />
                          <span className="truncate">{row.maps_query}</span>
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-end gap-2 border-t border-line pt-3">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={migrationMissing}
                        className="h-9 flex-1 gap-1.5 rounded-xl border-line bg-white text-xs font-semibold text-primary hover:bg-surface"
                        onClick={() => setEditing({ kind: "explore", row })}
                      >
                        <Pencil className="size-3.5" aria-hidden="true" />
                        Edit
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={migrationMissing}
                        aria-label={`Hapus tempat ${row.caption}`}
                        className="h-9 w-9 shrink-0 rounded-xl border-danger/30 bg-white p-0 text-danger hover:bg-danger/10 hover:text-danger"
                        onClick={() => setToDelete({ kind: "explore", id: row.id, label: row.caption })}
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {editing && (
        <ContentFormDialog
          key={`${editing.kind}-${editing.row?.id ?? "new"}`}
          kind={editing.kind}
          row={editing.row}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            router.refresh();
          }}
        />
      )}

      <Dialog open={Boolean(toDelete)} onOpenChange={(open) => !open && setToDelete(null)}>
        <DialogContent className="max-w-md rounded-3xl p-6">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-heading text-lg font-bold text-danger">
              <AlertTriangle className="size-5" aria-hidden="true" />
              Hapus {toDelete?.kind === "facility" ? "Fasilitas" : "Tempat Jelajah"}?
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed text-ink-muted">
              <strong className="text-ink">{toDelete?.label ?? ""}</strong> akan dihapus permanen dari
              halaman publik.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4 flex items-center justify-end gap-2">
            <Button type="button" variant="outline" className="h-11 rounded-xl" onClick={() => setToDelete(null)}>
              Batal
            </Button>
            <Button
              type="button"
              className="h-11 gap-2 rounded-xl bg-danger text-white hover:bg-danger/90"
              onClick={confirmDelete}
              disabled={isDeleting}
            >
              {isDeleting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Trash2 className="size-4" aria-hidden="true" />}
              Ya, hapus
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
