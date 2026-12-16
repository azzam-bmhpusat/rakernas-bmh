"use client";

import { AdminPage } from "@/components/motion/admin-motion";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  ExternalLink,
  Image as ImageIcon,
  Images,
  Link2,
  Loader2,
  Pencil,
  Plus,
  Presentation,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CONTENT_KINDS, rowToFormValues, type ContentKind, type FieldColSpan, type FieldConfig } from "@/lib/content/admin-config";
import Image from "next/image";
import { CONTENT_IMAGE_MAX_BYTES, CONTENT_IMAGE_MIME, CONTENT_MEDIA_MAX_BYTES, contentImageUrl, linkHostLabel, type ContentResult, type FieldErrors, type NotulaSesi } from "@/lib/content/schema";
import { deleteContent, saveContent } from "@/app/(admin)/kelola-konten/actions";
import { MateriFormDialog } from "@/components/admin/materi-form-dialog";
import { IMAGE_ACCEPT, UNREADABLE_IMAGE, shrinkImage, type ShrinkImageOptions } from "@/lib/shrink-image";

export type ContentRowData = Record<string, unknown> & { id: number };

const HIGHLIGHT_CARD_THEMES = [
  "border-brand-green/25 bg-green-100/40",
  "border-brand-gold/45 bg-gold-50",
  "border-line bg-surface",
];

/** Tabel / kartu + dialog tambah/edit/hapus untuk satu jenis konten (lihat CONTENT_KINDS). */
export function ContentManager({
  kind,
  rows,
  renderActions,
  createHref,
  editHrefTemplate,
  pageTitle,
  pageDescription,
  publicHref,
  tenantName,
  secondaryHeader = false,
  sectionSubtitle,
}: {
  kind: ContentKind;
  rows: ContentRowData[];
  /** Aksi tambahan per baris (mis. "Edit penghuni" pada kamar). */
  renderActions?: (row: ContentRowData) => React.ReactNode;
  /** Jika diisi, tombol "Tambah ..." menavigasi ke halaman terpisah alih-alih membuka dialog. */
  createHref?: string;
  /** Jika diisi, template URL edit per baris (mis. "/kelola-konten/notula-rapat/[id]/edit"). */
  editHrefTemplate?: string;
  /** Judul halaman lengkap saat ContentManager merender Page Header terpadu. */
  pageTitle?: string;
  pageDescription?: string;
  publicHref?: string;
  tenantName?: string;
  /** Jadikan tombol tambah pada header section sebagai outline sekunder (dipakai di Keputusan Kunci & Info). */
  secondaryHeader?: boolean;
  sectionSubtitle?: string;
}) {
  const cfg = CONTENT_KINDS[kind];
  const router = useRouter();
  const [editing, setEditing] = useState<ContentRowData | "new" | null>(null);
  const [toDelete, setToDelete] = useState<ContentRowData | null>(null);
  const [query, setQuery] = useState("");
  const [subFilter, setSubFilter] = useState<string>("all");
  const [isPending, startTransition] = useTransition();

  const confirmDelete = () => {
    if (!toDelete) return;
    startTransition(async () => {
      const res = await deleteContent(kind, toDelete.id);
      if (!res.success) return void toast.error(res.error);
      toast.success(`${cfg.title} dihapus.`);
      setToDelete(null);
      router.refresh();
    });
  };

  const labelColumn = cfg.columns.find((c) => c.type !== "image")?.name ?? "";
  const label = (row: ContentRowData) => String(row[labelColumn] ?? row.judul ?? row.nomor ?? "");

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => {
      const v = rowToFormValues(row);
      if (q) {
        const hay = Object.values(v).join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (kind === "album" && subFilter !== "all") {
        const hasDrive = Boolean(v.driveUrl?.trim());
        if (subFilter === "linked" && !hasDrive) return false;
        if (subFilter === "missing" && hasDrive) return false;
      }
      if (kind === "materi" && subFilter !== "all") {
        const fmt = (v.format || "").toUpperCase();
        if (subFilter === "PPT") {
          if (fmt !== "PPT" && fmt !== "PPTX") return false;
        } else if (fmt !== subFilter) {
          return false;
        }
      }
      if (kind === "notula" && subFilter !== "all") {
        if ((v.status || "Final") !== subFilter) return false;
      }
      return true;
    });
  }, [rows, query, subFilter, kind]);

  const albumStats = useMemo(() => {
    if (kind !== "album") return null;
    const values = rows.map(rowToFormValues);
    const totalPhotos = values.reduce((sum, v) => sum + (Number(v.jumlahFoto) || 0), 0);
    const linked = values.filter((v) => Boolean(v.driveUrl?.trim())).length;
    return { totalPhotos, linked, missing: rows.length - linked };
  }, [kind, rows]);

  const materiStats = useMemo(() => {
    if (kind !== "materi") return null;
    const uploaded = rows.filter((r) => r.source_type === "upload" && Boolean(r.file_path)).length;
    const pdf = rows.filter((r) => String(r.format ?? "").toUpperCase() === "PDF").length;
    const ppt = rows.filter((r) => {
      const f = String(r.format ?? "").toUpperCase();
      return f === "PPT" || f === "PPTX";
    }).length;
    const link = rows.filter((r) => String(r.format ?? "").toUpperCase() === "LINK").length;
    const linked = rows.filter(
      (r) => r.source_type !== "upload" && Boolean(rowToFormValues(r).driveUrl?.trim()),
    ).length;
    return { uploaded, linked, pdf, ppt, link };
  }, [kind, rows]);

  const notulaStats = useMemo(() => {
    if (kind !== "notula") return null;
    const finalCnt = rows.filter((r) => String(r.status ?? "Final") === "Final").length;
    return { finalCnt, draftCnt: rows.length - finalCnt };
  }, [kind, rows]);

  const addButtonLabel = kind === "highlight" ? "Tambah Poin" : `Tambah ${cfg.singular}`;

  const renderAddControl = (primary: boolean, className?: string) =>
    createHref ? (
      <Link
        href={createHref}
        className={buttonVariants({
          variant: primary ? "default" : "outline",
          className: cn(
            "h-10 gap-2 rounded-xl text-xs font-semibold sm:h-[42px] sm:text-sm",
            primary
              ? "bg-primary text-white hover:bg-brand-green-deep"
              : "border-primary bg-white text-primary hover:bg-secondary",
            className
          ),
        })}
      >
        <Plus className="size-4" aria-hidden="true" />
        <span>{addButtonLabel}</span>
      </Link>
    ) : (
      <Button
        type="button"
        variant={primary ? "default" : "outline"}
        onClick={() => setEditing("new")}
        className={cn(
          "h-10 gap-2 rounded-xl text-xs font-semibold sm:h-[42px] sm:text-sm",
          primary
            ? "bg-primary text-white hover:bg-brand-green-deep"
            : "border-primary bg-white text-primary hover:bg-secondary",
          className
        )}
      >
        <Plus className="size-4" aria-hidden="true" />
        <span>{addButtonLabel}</span>
      </Button>
    );

  const renderEditAction = (row: ContentRowData, compact = false) =>
    editHrefTemplate ? (
      <Link
        href={editHrefTemplate.replace("[id]", String(row.id))}
        aria-label={`Edit ${label(row)}`}
        className={buttonVariants({
          variant: "outline",
          size: compact ? "icon-sm" : "sm",
          className: compact
            ? "size-8 rounded-lg border-line bg-white hover:bg-secondary"
            : "h-8 gap-1.5 rounded-lg border-line bg-white hover:bg-secondary",
        })}
      >
        <Pencil className="size-3.5 text-primary" aria-hidden="true" />
        {!compact && <span>Edit</span>}
      </Link>
    ) : (
      <Button
        type="button"
        variant="outline"
        size={compact ? "icon-sm" : "sm"}
        aria-label={`Edit ${label(row)}`}
        className={
          compact
            ? "size-8 rounded-lg border-line bg-white hover:bg-secondary"
            : "h-8 gap-1.5 rounded-lg border-line bg-white hover:bg-secondary"
        }
        onClick={() => setEditing(row)}
      >
        <Pencil className="size-3.5 text-primary" aria-hidden="true" />
        {!compact && <span>Edit</span>}
      </Button>
    );

  const renderDeleteAction = (row: ContentRowData, compact = false) => (
    <Button
      type="button"
      variant={compact ? "ghost" : "outline"}
      size={compact ? "icon-sm" : "sm"}
      aria-label={`Hapus ${label(row)}`}
      className={
        compact
          ? "size-8 rounded-lg bg-red-50/70 text-danger hover:bg-red-100 hover:text-danger"
          : "h-8 gap-1.5 rounded-lg border-red-200 bg-red-50/70 text-danger hover:bg-red-100 hover:text-danger"
      }
      onClick={() => setToDelete(row)}
    >
      <Trash2 className="size-3.5" aria-hidden="true" />
      {!compact && <span>Hapus</span>}
    </Button>
  );

  return (
    <AdminPage as="section" className="space-y-5">
      {/* Page Header (jika dipakai sebagai halaman utama) */}
      {pageTitle ? (
        <header className="flex flex-col gap-3.5 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <p className="text-[11px] font-bold tracking-wider text-brand-green-text uppercase">
              {kind === "album" || kind === "materi" || kind === "notula"
                ? "Kelola Publikasi"
                : "Kelola Konten"}
              {tenantName ? ` • ${tenantName}` : ""}
            </p>
            <h1 className="font-heading text-2xl font-bold text-primary sm:text-[28px]">
              {pageTitle}
            </h1>
            {pageDescription && (
              <p className="hidden text-sm text-ink-muted sm:block">{pageDescription}</p>
            )}
          </div>
          <div className="flex items-center gap-2 sm:gap-2.5">
            {renderAddControl(true, "flex-1 sm:flex-initial sm:order-2 px-4 sm:px-5")}
            {publicHref && (
              <Link
                href={publicHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-line bg-white px-3.5 text-xs font-semibold text-primary shadow-2xs transition-colors hover:bg-secondary sm:order-1 sm:h-[42px] sm:px-4 sm:text-sm"
              >
                <span className="hidden sm:inline">Halaman Publik</span>
                <ExternalLink className="size-4 text-brand-green-text" aria-hidden="true" />
              </Link>
            )}
          </div>
        </header>
      ) : kind !== "highlight" && kind !== "info" ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-heading text-lg font-semibold text-primary">
            {cfg.title} <span className="text-sm font-normal text-ink-muted">({rows.length})</span>
          </h2>
          {renderAddControl(!secondaryHeader)}
        </div>
      ) : null}

      {/* KPI Strip untuk Album */}
      {kind === "album" && albumStats && (
        <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
          <div className="flex items-center gap-3 rounded-2xl border border-line bg-white p-3.5 shadow-2xs sm:p-4">
            <span className="hidden size-11 shrink-0 items-center justify-center rounded-xl bg-green-100 text-primary sm:flex">
              <Images className="size-5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-heading text-lg font-bold text-primary tabular-nums sm:text-2xl">
                {rows.length}
              </p>
              <p className="text-[11px] font-medium text-ink-muted sm:text-xs">Total Album</p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-line bg-white p-3.5 shadow-2xs sm:p-4">
            <span className="hidden size-11 shrink-0 items-center justify-center rounded-xl bg-gold-50 text-brand-gold-text sm:flex">
              <ImageIcon className="size-5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-heading text-lg font-bold text-primary tabular-nums sm:text-2xl">
                {albumStats.totalPhotos}
              </p>
              <p className="text-[11px] font-medium text-ink-muted sm:text-xs">Total Foto</p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-line bg-white p-3.5 shadow-2xs sm:p-4">
            <span className="hidden size-11 shrink-0 items-center justify-center rounded-xl bg-green-100/60 text-brand-green-text sm:flex">
              <Link2 className="size-5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-heading text-lg font-bold text-primary tabular-nums sm:text-2xl">
                {albumStats.linked} / {rows.length}
              </p>
              <p className="text-[11px] font-medium text-ink-muted sm:text-xs">Link Drive</p>
            </div>
          </div>
        </div>
      )}

      {/* KPI Strip untuk Materi */}
      {kind === "materi" && materiStats && (
        <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
          <div className="flex items-center gap-3 rounded-2xl border border-line bg-white p-3.5 shadow-2xs sm:p-4">
            <span className="hidden size-11 shrink-0 items-center justify-center rounded-xl bg-green-100 text-primary sm:flex">
              <Presentation className="size-5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-heading text-lg font-bold text-primary tabular-nums sm:text-2xl">
                {rows.length}
              </p>
              <p className="text-[11px] font-medium text-ink-muted sm:text-xs">Total Materi</p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-line bg-white p-3.5 shadow-2xs sm:p-4">
            <span className="hidden size-11 shrink-0 items-center justify-center rounded-xl bg-gold-50 text-brand-gold-text sm:flex">
              <Upload className="size-5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-heading text-lg font-bold text-primary tabular-nums sm:text-2xl">
                {materiStats.uploaded}
              </p>
              <p className="text-[11px] font-medium text-ink-muted sm:text-xs">File Diunggah</p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-line bg-white p-3.5 shadow-2xs sm:p-4">
            <span className="hidden size-11 shrink-0 items-center justify-center rounded-xl bg-green-100/60 text-brand-green-text sm:flex">
              <Link2 className="size-5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-heading text-lg font-bold text-primary tabular-nums sm:text-2xl">
                {materiStats.linked}
              </p>
              <p className="text-[11px] font-medium text-ink-muted sm:text-xs">Lampiran Link</p>
            </div>
          </div>
        </div>
      )}

      {/* Tampilan Khusus: Keputusan Kunci (Grid 3 Kartu Highlight) */}
      {kind === "highlight" ? (
        <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4 sm:px-5">
            <div>
              <h2 className="font-heading text-base font-bold text-primary sm:text-lg">
                {cfg.title}
              </h2>
              <p className="text-xs text-ink-muted">
                {sectionSubtitle || "Poin angka strategis yang ditampilkan pada ringkasan publikasi."}
              </p>
            </div>
            {renderAddControl(false, "h-9 px-3.5 text-xs")}
          </div>

          {rows.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-ink-muted">
              Belum ada poin keputusan kunci.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3.5 p-4 md:grid-cols-3 sm:p-5">
              {rows.map((row, idx) => {
                const v = rowToFormValues(row);
                const theme = HIGHLIGHT_CARD_THEMES[idx % HIGHLIGHT_CARD_THEMES.length];
                return (
                  <div
                    key={row.id}
                    className={cn(
                      "flex flex-col justify-between gap-3 rounded-2xl border p-4",
                      theme
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-md border border-line bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-primary tabular-nums">
                        #{idx + 1}
                      </span>
                      <div className="flex items-center gap-1">
                        {renderEditAction(row, true)}
                        {renderDeleteAction(row, true)}
                      </div>
                    </div>
                    <div className="space-y-1">
                      <p className="font-heading text-xl font-bold text-primary sm:text-2xl">
                        {v.nilai || "-"}
                      </p>
                      <p className="text-xs leading-relaxed font-medium text-ink-muted">
                        {v.label || "-"}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : kind === "info" ? (
        /* Tampilan Khusus: Info & Ketentuan (List Card Rapi) */
        <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4 sm:px-5">
            <div>
              <h2 className="font-heading text-base font-bold text-primary sm:text-lg">
                {cfg.title}
              </h2>
              <p className="text-xs text-ink-muted">
                {sectionSubtitle || "Aturan menginap dan fasilitas akomodasi peserta."}
              </p>
            </div>
            {renderAddControl(false, "h-9 px-3.5 text-xs")}
          </div>

          {rows.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-ink-muted">
              Belum ada info &amp; ketentuan.
            </p>
          ) : (
            <div className="divide-y divide-line">
              {rows.map((row) => {
                const v = rowToFormValues(row);
                return (
                  <div
                    key={row.id}
                    className="flex items-start justify-between gap-3 p-4 transition-colors hover:bg-surface/50 sm:px-5"
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="font-heading text-sm font-bold text-primary">
                        {v.judul || "-"}
                      </p>
                      <p className="text-xs leading-relaxed text-ink-muted">
                        {v.isi || "-"}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {renderEditAction(row, true)}
                      {renderDeleteAction(row, true)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Album, Materi, Notula, dan default */
        <>
          {(kind === "album" || kind === "materi" || kind === "notula") && (
            <div className="space-y-3 md:hidden">
              <div className="relative">
                <Search className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={
                    kind === "album"
                      ? "Cari judul album atau lokasi..."
                      : kind === "materi"
                        ? "Cari judul materi atau pemateri..."
                        : "Cari judul notula atau tempat..."
                  }
                  className="h-10 rounded-xl border-line bg-white pl-9 text-sm"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {kind === "album" &&
                  [
                    ["all", `Semua (${rows.length})`],
                    ["linked", `Drive Aktif (${albumStats?.linked ?? 0})`],
                    ["missing", `Belum Ada (${albumStats?.missing ?? 0})`],
                  ].map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setSubFilter(val)}
                      className={cn(
                        "cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors",
                        subFilter === val
                          ? "border-primary bg-primary text-white"
                          : "border-line bg-white text-primary"
                      )}
                    >
                      {lbl}
                    </button>
                  ))}

                {kind === "materi" &&
                  [
                    ["all", `Semua (${rows.length})`],
                    ["PDF", `PDF (${materiStats?.pdf ?? 0})`],
                    ["PPT", `PPT / PPTX (${materiStats?.ppt ?? 0})`],
                    ["LINK", `Link (${materiStats?.link ?? 0})`],
                  ].map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setSubFilter(val)}
                      className={cn(
                        "cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors",
                        subFilter === val
                          ? "border-primary bg-primary text-white"
                          : "border-line bg-white text-primary"
                      )}
                    >
                      {lbl}
                    </button>
                  ))}

                {kind === "notula" &&
                  [
                    ["all", `Semua (${rows.length})`],
                    ["Final", `Final (${notulaStats?.finalCnt ?? 0})`],
                    ["Draf", `Draf (${notulaStats?.draftCnt ?? 0})`],
                  ].map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setSubFilter(val)}
                      className={cn(
                        "cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors",
                        subFilter === val
                          ? "border-primary bg-primary text-white"
                          : "border-line bg-white text-primary"
                      )}
                    >
                      {lbl}
                    </button>
                  ))}
              </div>
            </div>
          )}

          {/* Mobile Cards (< md) */}
          <div className="space-y-2.5 md:hidden">
            {filteredRows.length === 0 ? (
              <div className="rounded-2xl border border-line bg-white px-4 py-10 text-center text-sm text-ink-muted shadow-2xs">
                Belum ada data yang sesuai.
              </div>
            ) : (
              filteredRows.map((row) => {
                const v = rowToFormValues(row);
                if (kind === "album") {
                  const hasLink = Boolean(v.driveUrl?.trim());
                  return (
                    <div key={row.id} className="space-y-3 rounded-2xl border border-line bg-white p-3.5 shadow-2xs">
                      <div className="flex items-center gap-3">
                        {v.coverPath ? (
                          <Image
                            src={contentImageUrl(v.coverPath)}
                            alt={`Sampul ${label(row)}`}
                            width={72}
                            height={54}
                            sizes="72px"
                            className="h-14 w-[72px] shrink-0 rounded-xl border border-line object-cover"
                          />
                        ) : (
                          <span className="flex h-14 w-[72px] shrink-0 items-center justify-center rounded-xl border border-line bg-green-100/50 text-brand-green-text">
                            <ImageIcon className="size-5" aria-hidden="true" />
                          </span>
                        )}
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <p className="line-clamp-2 font-heading text-sm font-bold text-primary">
                            {v.judul || "-"}
                          </p>
                          <p className="truncate text-xs text-ink-muted">
                            {v.tanggal || "-"} &bull; {v.lokasi || "-"}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="rounded-full border border-line bg-surface px-2.5 py-0.5 text-[10px] font-semibold text-primary">
                            {v.jumlahFoto || "0"} foto
                          </span>
                          <span
                            className={cn(
                              "rounded-full px-2.5 py-0.5 text-[10px] font-semibold",
                              hasLink
                                ? "bg-green-100 text-brand-green-deep"
                                : "bg-gold-100 text-brand-gold-text"
                            )}
                          >
                            {hasLink ? "Drive Aktif" : "Belum Ada Link"}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          {renderEditAction(row, true)}
                          {renderDeleteAction(row, true)}
                        </div>
                      </div>
                    </div>
                  );
                }

                if (kind === "materi") {
                  const fmt = (v.format || "PDF").toUpperCase();
                  const isUpload = v.sourceType === "upload" && Boolean(v.filePath?.trim());
                  const hasSource = isUpload || Boolean(v.driveUrl?.trim());
                  const host = !isUpload ? linkHostLabel(v.driveUrl) : "";
                  return (
                    <div key={row.id} className="space-y-2 rounded-2xl border border-line bg-white p-3.5 shadow-2xs">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className={cn(
                              "shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold",
                              fmt === "PDF"
                                ? "bg-gold-100 text-brand-gold-text"
                                : fmt === "LINK"
                                  ? "bg-sky-100 text-sky-800"
                                  : "bg-green-100 text-brand-green-deep"
                            )}
                          >
                            {fmt}
                          </span>
                          {isUpload ? (
                            <span className="truncate text-[11px] font-medium text-ink-muted">
                              {v.fileName || v.ukuran}
                            </span>
                          ) : (v.ukuran && v.ukuran !== "0 MB") || host ? (
                            <span className="truncate text-[11px] font-medium text-ink-muted">
                              {v.ukuran && v.ukuran !== "0 MB" ? v.ukuran : host}
                            </span>
                          ) : null}
                        </div>
                        <span
                          className={cn(
                            "shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold",
                            hasSource
                              ? "bg-green-100 text-brand-green-deep"
                              : "bg-gold-100 text-brand-gold-text"
                          )}
                        >
                          {isUpload ? "File Bucket" : hasSource ? "Lampiran Link" : "Belum Ada"}
                        </span>
                      </div>

                      <p className="font-heading text-sm font-bold text-primary">{v.judul || "-"}</p>
                      <p className="truncate text-xs text-ink">
                        {v.pemateri || "-"}
                        {v.jabatan ? ` • ${v.jabatan}` : ""}
                      </p>
                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <span className="truncate text-[11px] text-ink-muted">
                          {v.sesi || "-"} &bull; {v.tanggal || "-"}
                        </span>
                        <div className="flex shrink-0 items-center gap-1">
                          {renderEditAction(row, true)}
                          {renderDeleteAction(row, true)}
                        </div>
                      </div>
                    </div>
                  );
                }

                if (kind === "notula") {
                  const isFinal = (v.status || "Final") === "Final";
                  return (
                    <div key={row.id} className="space-y-2 rounded-2xl border border-line bg-white p-3.5 shadow-2xs">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-0.5 text-[10px] font-bold",
                            isFinal
                              ? "bg-green-100 text-brand-green-deep"
                              : "bg-gold-100 text-brand-gold-text"
                          )}
                        >
                          {v.status || "Final"}
                        </span>
                        <div className="flex items-center gap-1">
                          {renderEditAction(row, true)}
                          {renderDeleteAction(row, true)}
                        </div>
                      </div>
                      <p className="font-heading text-sm font-bold text-primary">{v.judul || "-"}</p>
                      <p className="text-xs font-medium text-ink">
                        Notulis: {v.notulis || "-"}
                        {v.jumlahPeserta ? ` • ${v.jumlahPeserta} peserta` : ""}
                      </p>
                      <p className="text-[11px] text-ink-muted">
                        {v.tanggal || "-"} &bull; {v.tempat || "-"}
                      </p>
                    </div>
                  );
                }

                return (
                  <div key={row.id} className="space-y-2 rounded-2xl border border-line bg-white p-3.5 shadow-2xs">
                    <p className="font-heading text-sm font-bold text-primary">{label(row)}</p>
                    <div className="flex justify-end gap-2">
                      {renderActions?.(row)}
                      {renderEditAction(row)}
                      {renderDeleteAction(row)}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop Card + Table */}
          <div className="hidden overflow-hidden rounded-2xl border border-line bg-white shadow-2xs md:block">
            {(kind === "album" || kind === "materi" || kind === "notula") && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="relative w-64 lg:w-72">
                    <Search className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
                    <Input
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder={
                        kind === "album"
                          ? "Cari judul album atau lokasi..."
                          : kind === "materi"
                            ? "Cari judul materi atau pemateri..."
                            : "Cari judul notula atau tempat..."
                      }
                      className="h-10 rounded-xl border-line bg-surface pl-9 text-xs"
                    />
                  </div>

                  {kind === "materi" && (
                    <div className="flex items-center gap-1 rounded-xl border border-line bg-surface p-1">
                      {[
                        ["all", `Semua (${rows.length})`],
                        ["PDF", `PDF (${materiStats?.pdf ?? 0})`],
                        ["PPT", `PPT / PPTX (${materiStats?.ppt ?? 0})`],
                        ["LINK", `Link (${materiStats?.link ?? 0})`],
                      ].map(([val, lbl]) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setSubFilter(val)}
                          className={cn(
                            "cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                            subFilter === val
                              ? "bg-primary text-white"
                              : "text-ink-muted hover:text-primary"
                          )}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  )}

                  {kind === "notula" && (
                    <div className="flex items-center gap-1 rounded-xl border border-line bg-surface p-1">
                      {[
                        ["all", `Semua (${rows.length})`],
                        ["Final", `Final (${notulaStats?.finalCnt ?? 0})`],
                        ["Draf", `Draf (${notulaStats?.draftCnt ?? 0})`],
                      ].map(([val, lbl]) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setSubFilter(val)}
                          className={cn(
                            "cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                            subFilter === val
                              ? "bg-primary text-white"
                              : "text-ink-muted hover:text-primary"
                          )}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  )}

                  {kind === "album" && (
                    <div className="flex items-center gap-1 rounded-xl border border-line bg-surface p-1">
                      {[
                        ["all", "Semua Status"],
                        ["linked", "Terhubung"],
                        ["missing", "Belum Ada"],
                      ].map(([val, lbl]) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setSubFilter(val)}
                          className={cn(
                            "cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                            subFilter === val
                              ? "bg-primary text-white"
                              : "text-ink-muted hover:text-primary"
                          )}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <span className="rounded-full border border-brand-green/25 bg-green-100/50 px-3 py-1 text-xs font-semibold text-primary tabular-nums">
                  {filteredRows.length} {cfg.singular.toLowerCase()}
                </span>
              </div>
            )}

            <Table>
              <TableHeader className="bg-surface">
                <TableRow className="border-line hover:bg-surface">
                  {kind === "album" ? (
                    <>
                      <TableHead className="w-28 text-xs font-bold text-ink-muted">Sampul</TableHead>
                      <TableHead className="text-xs font-bold text-ink-muted">Judul &amp; Deskripsi Album</TableHead>
                      <TableHead className="w-52 text-xs font-bold text-ink-muted">Tanggal &amp; Lokasi</TableHead>
                      <TableHead className="w-24 text-center text-xs font-bold text-ink-muted">Foto</TableHead>
                      <TableHead className="w-32 text-center text-xs font-bold text-ink-muted">Link Drive</TableHead>
                      <TableHead className="w-24 text-right text-xs font-bold text-ink-muted">Aksi</TableHead>
                    </>
                  ) : kind === "materi" ? (
                    <>
                      <TableHead className="text-xs font-bold text-ink-muted">Judul &amp; Format File</TableHead>
                      <TableHead className="w-56 text-xs font-bold text-ink-muted">Pemateri &amp; Jabatan</TableHead>
                      <TableHead className="w-52 text-xs font-bold text-ink-muted">Sesi &amp; Jadwal</TableHead>
                      <TableHead className="w-32 text-center text-xs font-bold text-ink-muted">Sumber</TableHead>
                      <TableHead className="w-24 text-right text-xs font-bold text-ink-muted">Aksi</TableHead>
                    </>
                  ) : kind === "notula" ? (
                    <>
                      <TableHead className="text-xs font-bold text-ink-muted">Judul Notula &amp; Notulis</TableHead>
                      <TableHead className="w-44 text-xs font-bold text-ink-muted">Tanggal &amp; Waktu</TableHead>
                      <TableHead className="w-48 text-xs font-bold text-ink-muted">Tempat</TableHead>
                      <TableHead className="w-24 text-center text-xs font-bold text-ink-muted">Peserta</TableHead>
                      <TableHead className="w-28 text-center text-xs font-bold text-ink-muted">Status</TableHead>
                      <TableHead className="w-24 text-right text-xs font-bold text-ink-muted">Aksi</TableHead>
                    </>
                  ) : (
                    <>
                      {cfg.columns.map((c) => (
                        <TableHead key={c.name} className="text-xs font-bold text-ink-muted">
                          {c.label}
                        </TableHead>
                      ))}
                      <TableHead className="text-right text-xs font-bold text-ink-muted">Aksi</TableHead>
                    </>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="py-10 text-center text-sm text-ink-muted">
                      Belum ada data.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredRows.map((row) => {
                    const v = rowToFormValues(row);
                    if (kind === "album") {
                      const hasLink = Boolean(v.driveUrl?.trim());
                      return (
                        <TableRow key={row.id} className="border-line hover:bg-surface/60">
                          <TableCell>
                            {v.coverPath ? (
                              <Image
                                src={contentImageUrl(v.coverPath)}
                                alt={`Sampul ${label(row)}`}
                                width={84}
                                height={56}
                                sizes="84px"
                                className="h-14 w-[84px] rounded-xl border border-line object-cover"
                              />
                            ) : (
                              <span className="flex h-14 w-[84px] items-center justify-center rounded-xl border border-line bg-green-100/50 text-brand-green-text">
                                <ImageIcon className="size-5" aria-hidden="true" />
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="whitespace-normal">
                            <p className="text-sm font-bold text-primary">{v.judul || "-"}</p>
                            {v.deskripsi && (
                              <p className="mt-0.5 line-clamp-1 text-xs text-ink-muted">{v.deskripsi}</p>
                            )}
                          </TableCell>
                          <TableCell className="whitespace-normal">
                            <p className="text-xs font-semibold text-ink">{v.tanggal || "-"}</p>
                            <p className="text-[11px] text-ink-muted">{v.lokasi || "-"}</p>
                          </TableCell>
                          <TableCell className="text-center">
                            <span className="inline-flex rounded-full border border-line bg-surface px-2.5 py-0.5 text-[11px] font-semibold text-primary tabular-nums">
                              {v.jumlahFoto || "0"} foto
                            </span>
                          </TableCell>
                          <TableCell className="text-center">
                            <Badge
                              className={cn(
                                "inline-flex items-center gap-1 text-[11px] font-semibold",
                                hasLink
                                  ? "border-brand-green/30 bg-green-100 text-brand-green-deep hover:bg-green-100"
                                  : "border-brand-gold/40 bg-gold-100 text-brand-gold-text hover:bg-gold-100"
                              )}
                            >
                              {hasLink ? (
                                <Check className="size-3" aria-hidden="true" />
                              ) : (
                                <AlertCircle className="size-3" aria-hidden="true" />
                              )}
                              {hasLink ? "Terhubung" : "Belum Ada"}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex justify-end gap-1.5">
                              {renderEditAction(row, true)}
                              {renderDeleteAction(row, true)}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    }

                    if (kind === "materi") {
                      const fmt = (v.format || "PDF").toUpperCase();
                      const isUpload = v.sourceType === "upload" && Boolean(v.filePath?.trim());
                      const hasSource = isUpload || Boolean(v.driveUrl?.trim());
                      const host = !isUpload ? linkHostLabel(v.driveUrl) : "";
                      return (
                        <TableRow key={row.id} className="border-line hover:bg-surface/60">
                          <TableCell className="whitespace-normal">
                            <p className="text-sm font-bold text-primary">{v.judul || "-"}</p>
                            <div className="mt-1 flex flex-wrap items-center gap-2">
                              <span
                                className={cn(
                                  "rounded-md px-2 py-0.5 text-[10px] font-bold",
                                  fmt === "PDF"
                                    ? "bg-gold-100 text-brand-gold-text"
                                    : fmt === "LINK"
                                      ? "bg-sky-100 text-sky-800"
                                      : "bg-green-100 text-brand-green-deep"
                                )}
                              >
                                {fmt}
                              </span>
                              {isUpload ? (
                                <span className="text-[11px] font-medium text-ink-muted">
                                  {[v.fileName, v.ukuran].filter(Boolean).join(" • ")}
                                </span>
                              ) : (
                                <>
                                  {v.ukuran && v.ukuran !== "0 MB" && (
                                    <span className="text-[11px] font-medium text-ink-muted">{v.ukuran}</span>
                                  )}
                                  {host && (
                                    <span className="text-[11px] font-medium text-ink-muted">{host}</span>
                                  )}
                                </>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="whitespace-normal">
                            <p className="text-xs font-semibold text-ink">{v.pemateri || "-"}</p>
                            {v.jabatan && <p className="text-[11px] text-ink-muted">{v.jabatan}</p>}
                          </TableCell>
                          <TableCell className="whitespace-normal">
                            <p className="text-xs font-semibold text-primary">{v.sesi || "-"}</p>
                            <p className="text-[11px] text-ink-muted">
                              {v.tanggal || "-"}
                              {v.waktu ? ` • ${v.waktu}` : ""}
                            </p>
                          </TableCell>
                          <TableCell className="text-center">
                            <Badge
                              className={cn(
                                "inline-flex items-center gap-1 text-[11px] font-semibold",
                                hasSource
                                  ? "border-brand-green/30 bg-green-100 text-brand-green-deep hover:bg-green-100"
                                  : "border-brand-gold/40 bg-gold-100 text-brand-gold-text hover:bg-gold-100"
                              )}
                            >
                              {hasSource ? (
                                <Check className="size-3" aria-hidden="true" />
                              ) : (
                                <AlertCircle className="size-3" aria-hidden="true" />
                              )}
                              {isUpload ? "File Bucket" : hasSource ? "Link" : "Belum Ada"}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex justify-end gap-1.5">
                              {renderEditAction(row, true)}
                              {renderDeleteAction(row, true)}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    }

                    if (kind === "notula") {
                      const isFinal = (v.status || "Final") === "Final";
                      return (
                        <TableRow key={row.id} className="border-line hover:bg-surface/60">
                          <TableCell className="whitespace-normal">
                            <p className="text-sm font-bold text-primary">{v.judul || "-"}</p>
                            <p className="mt-0.5 text-[11px] text-ink-muted">
                              Notulis: {v.notulis || "-"}
                            </p>
                          </TableCell>
                          <TableCell className="whitespace-normal">
                            <p className="text-xs font-semibold text-ink">{v.tanggal || "-"}</p>
                            {v.waktu && <p className="text-[11px] text-ink-muted">{v.waktu}</p>}
                          </TableCell>
                          <TableCell className="text-xs font-medium text-ink-muted whitespace-normal">
                            {v.tempat || "-"}
                          </TableCell>
                          <TableCell className="text-center text-xs font-semibold text-primary tabular-nums">
                            {v.jumlahPeserta ? `${v.jumlahPeserta} orang` : "-"}
                          </TableCell>
                          <TableCell className="text-center">
                            <Badge
                              className={cn(
                                "text-[11px] font-bold",
                                isFinal
                                  ? "border-brand-green/30 bg-green-100 text-brand-green-deep hover:bg-green-100"
                                  : "border-brand-gold/40 bg-gold-100 text-brand-gold-text hover:bg-gold-100"
                              )}
                            >
                              {v.status || "Final"}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex justify-end gap-1.5">
                              {renderEditAction(row, true)}
                              {renderDeleteAction(row, true)}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    }

                    return (
                      <TableRow key={row.id} className="border-line hover:bg-surface/60">
                        {cfg.columns.map((c) => (
                          <TableCell key={c.name} className="max-w-xs truncate">
                            {v[c.name] || "-"}
                          </TableCell>
                        ))}
                        <TableCell>
                          <div className="flex flex-wrap justify-end gap-2">
                            {renderActions?.(row)}
                            {renderEditAction(row)}
                            {renderDeleteAction(row)}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </>
      )}

      {editing &&
        (kind === "materi" ? (
          <MateriFormDialog
            key={editing === "new" ? "new" : editing.id}
            row={editing === "new" ? null : editing}
            onClose={() => setEditing(null)}
            onSaved={() => {
              setEditing(null);
              router.refresh();
            }}
          />
        ) : (
          <ContentFormDialog
            key={editing === "new" ? "new" : editing.id}
            kind={kind}
            row={editing === "new" ? null : editing}
            onClose={() => setEditing(null)}
            onSaved={() => { setEditing(null); router.refresh(); }}
          />
        ))}

      <Dialog open={Boolean(toDelete)} onOpenChange={(open) => !open && setToDelete(null)}>
        <DialogContent className="max-w-md rounded-3xl p-6">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-heading text-lg font-bold text-danger">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              Hapus {cfg.singular}?
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed text-ink-muted">
              <strong className="text-ink">{toDelete ? label(toDelete) : ""}</strong> akan dihapus permanen dari halaman publik.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
            <Button type="button" variant="outline" className="h-11 rounded-xl" onClick={() => setToDelete(null)}>Batal</Button>
            <Button type="button" className="h-11 gap-2 rounded-xl bg-danger text-white hover:bg-danger/90" onClick={confirmDelete} disabled={isPending}>
              {isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Trash2 className="h-4 w-4" aria-hidden="true" />}
              Ya, hapus
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminPage>
  );
}

const SHRINK_PRESETS: Partial<Record<ContentKind, ShrinkImageOptions>> = {
  dresscode: { maxSide: 960, quality: 0.78, targetMaxBytes: 220 * 1024, maxBytes: CONTENT_MEDIA_MAX_BYTES },
  facility: { maxSide: 960, quality: 0.78, targetMaxBytes: 220 * 1024, maxBytes: CONTENT_MEDIA_MAX_BYTES },
  explore: { maxSide: 1200, quality: 0.78, targetMaxBytes: 280 * 1024, maxBytes: CONTENT_MEDIA_MAX_BYTES },
  album: { maxSide: 1280, quality: 0.80, targetMaxBytes: 320 * 1024, maxBytes: CONTENT_IMAGE_MAX_BYTES },
};

const FIELD_COL_SPAN: Record<FieldColSpan, string> = {
  2: "md:col-span-2",
  3: "md:col-span-3",
  4: "md:col-span-4",
  5: "md:col-span-5",
  6: "md:col-span-6",
  8: "md:col-span-8",
  9: "md:col-span-9",
  12: "md:col-span-12",
};

export function ContentFormDialog({
  kind, row, onClose, onSaved,
}: { kind: ContentKind; row: ContentRowData | null; onClose: () => void; onSaved: () => void }) {
  const cfg = CONTENT_KINDS[kind];
  const isWide = Boolean(cfg.wideDialog);
  const initial = row ? rowToFormValues(row) : {};
  const [errors, setErrors] = useState<FieldErrors>({});
  const [isPending, startTransition] = useTransition();

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    if (row) fd.set("id", String(row.id));
    const shrinkOpts = SHRINK_PRESETS[kind];
    const maxBytes = shrinkOpts?.maxBytes ?? CONTENT_IMAGE_MAX_BYTES;
    const maxLabel = maxBytes <= 1024 * 1024 ? "1 MB" : "2 MB";
    startTransition(async () => {
      // Foto dari HP sering 3–8 MB: perkecil di browser ke WebP ringan sebelum upload.
      for (const f of cfg.fields) {
        if (f.type !== "image") continue;
        const file = fd.get(f.name);
        if (!(file instanceof File) || file.size === 0) continue;
        try {
          fd.set(f.name, await shrinkImage(file, f.name, shrinkOpts));
        } catch (err) {
          // File asli hanya boleh dikirim bila formatnya sudah diterima server dan ukurannya pas.
          const serverReady = (CONTENT_IMAGE_MIME as readonly string[]).includes(file.type) && file.size <= maxBytes;
          if (!serverReady) {
            const msg = file.size > maxBytes && (CONTENT_IMAGE_MIME as readonly string[]).includes(file.type)
              ? `Gambar terlalu besar (maksimal ${maxLabel}) dan tidak dapat diperkecil otomatis.`
              : err instanceof Error ? err.message : UNREADABLE_IMAGE;
            setErrors({ [f.name]: msg });
            toast.error(msg);
            return;
          }
        }
      }
      const res: ContentResult = await saveContent(kind, fd);
      if (!res.success) {
        setErrors(res.fieldErrors ?? {});
        toast.error(res.error);
        return;
      }
      toast.success(row ? "Perubahan disimpan." : `${cfg.title} ditambahkan.`);
      onSaved();
    });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !isPending && onClose()}>
      <DialogContent
        className={
          isWide
            ? "max-h-[92svh] overflow-y-auto rounded-3xl p-5 sm:max-w-3xl sm:p-6 lg:max-w-4xl"
            : "max-h-[90svh] overflow-y-auto rounded-3xl p-6 sm:max-w-lg"
        }
      >
        <DialogHeader>
          <DialogTitle className="font-heading text-lg font-bold text-primary">
            {row ? `Edit ${cfg.singular}` : `Tambah ${cfg.singular}`}
          </DialogTitle>
          <DialogDescription className="text-xs text-ink-muted">Perubahan langsung tampil di halaman publik.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4" noValidate>
          {isWide ? (
            <div className="grid grid-cols-1 gap-x-4 gap-y-3 md:grid-cols-12">
              {cfg.fields.map((f) => (
                <div key={f.name} className={f.colSpan ? FIELD_COL_SPAN[f.colSpan] : "md:col-span-12"}>
                  <Field field={f} defaultValue={initial[f.name] ?? ""} error={errors[f.name]} isEdit={Boolean(row)} />
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-4">
              {cfg.fields.map((f) => (
                <Field key={f.name} field={f} defaultValue={initial[f.name] ?? ""} error={errors[f.name]} isEdit={Boolean(row)} />
              ))}
            </div>
          )}
          <DialogFooter className="mx-0 mb-0 rounded-none border-0 bg-transparent p-0 pt-2">
            <Button type="button" variant="outline" className="h-11 rounded-xl" onClick={onClose} disabled={isPending}>Batal</Button>
            <Button type="submit" className="h-11 gap-2 rounded-xl" disabled={isPending}>
              {isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Simpan
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const EMPTY_SESI: NotulaSesi = { tema: "", pengisi: "", isi: "" };

function parseSesi(value: string): NotulaSesi[] {
  try {
    const arr: unknown = JSON.parse(value || "[]");
    if (Array.isArray(arr)) {
      return arr.map((s: Partial<NotulaSesi>) => ({ tema: s?.tema ?? "", pengisi: s?.pengisi ?? "", isi: s?.isi ?? "" }));
    }
  } catch { /* nilai lama tidak valid: mulai kosong */ }
  return [];
}

/** Daftar sesi berulang (Tema / Narasumber / Isi); dikirim sebagai JSON di satu input tersembunyi. */
export function SesiEditor({ name, defaultValue, invalid, describedBy }: { name: string; defaultValue: string; invalid: boolean; describedBy?: string }) {
  const [items, setItems] = useState<NotulaSesi[]>(() => {
    const parsed = parseSesi(defaultValue);
    return parsed.length ? parsed : [{ ...EMPTY_SESI }];
  });
  const update = (i: number, key: keyof NotulaSesi, v: string) =>
    setItems((prev) => prev.map((s, j) => (j === i ? { ...s, [key]: v } : s)));
  // Blok yang seluruhnya kosong tidak ikut disimpan.
  const filled = items.filter((s) => s.tema.trim() || s.pengisi.trim() || s.isi.trim());

  return (
    <div className="space-y-3">
      <input type="hidden" name={name} value={JSON.stringify(filled)} />
      {items.map((s, i) => {
        const base = `${name}-${i}`;
        return (
          <div key={i} className="space-y-3 rounded-2xl border border-line p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink-muted">Narasumber {i + 1}</span>
              {items.length > 1 && (
                <Button type="button" variant="ghost" size="sm" className="h-8 gap-1.5 rounded-lg text-danger"
                  onClick={() => setItems((prev) => prev.filter((_, j) => j !== i))}>
                  <Trash2 className="size-3.5" aria-hidden="true" />
                  Hapus
                </Button>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${base}-tema`}>Tema</Label>
              <Input id={`${base}-tema`} value={s.tema} onChange={(e) => update(i, "tema", e.target.value)}
                aria-invalid={invalid || undefined} aria-describedby={describedBy} className="h-11 rounded-xl" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${base}-pengisi`}>Narasumber</Label>
              <Input id={`${base}-pengisi`} value={s.pengisi} onChange={(e) => update(i, "pengisi", e.target.value)}
                aria-invalid={invalid || undefined} aria-describedby={describedBy} className="h-11 rounded-xl" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${base}-isi`}>Isi</Label>
              <Textarea id={`${base}-isi`} value={s.isi} onChange={(e) => update(i, "isi", e.target.value)} rows={4} />
            </div>
          </div>
        );
      })}
      <Button type="button" variant="outline" className="h-10 w-full gap-2 rounded-xl"
        onClick={() => setItems((prev) => [...prev, { ...EMPTY_SESI }])} disabled={items.length >= 50}>
        <Plus className="size-4" aria-hidden="true" />
        Tambah narasumber
      </Button>
    </div>
  );
}

const selectClass =
  "h-11 w-full rounded-xl border border-input bg-transparent px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export function Field({ field: f, defaultValue, error, isEdit }: { field: FieldConfig; defaultValue: string; error?: string; isEdit: boolean }) {
  const id = `field-${f.name}`;
  const common = { id, name: f.name, "aria-invalid": Boolean(error) || undefined, "aria-describedby": error || f.hint ? `${id}-desc` : undefined };
  let control: React.ReactNode;
  switch (f.type) {
    case "textarea":
    case "lines":
      control = <Textarea {...common} defaultValue={defaultValue} rows={f.rows ?? (f.type === "lines" ? 5 : 3)} />;
      break;
    case "select":
      control = (
        <select {...common} defaultValue={defaultValue || f.options?.[0]} className={selectClass}>
          {f.options?.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      );
      break;
    case "image":
      control = <Input {...common} type="file" accept={IMAGE_ACCEPT} className="h-11 rounded-xl" />;
      break;
    case "sesi":
      control = <SesiEditor name={f.name} defaultValue={defaultValue} invalid={Boolean(error)} describedBy={common["aria-describedby"]} />;
      break;
    default:
      control = (
        <Input
          {...common}
          type={f.type === "number" ? "number" : f.type === "date" ? "date" : f.type === "url" ? "url" : "text"}
          inputMode={f.type === "number" ? "numeric" : undefined}
          defaultValue={defaultValue}
          placeholder={f.placeholder}
          className="h-11 rounded-xl"
        />
      );
  }
  if (f.type === "sesi") {
    return (
      <fieldset className="space-y-2" aria-describedby={common["aria-describedby"]}>
        <legend className="text-sm font-medium">{f.label}</legend>
        {(error || f.hint) && (
          <p id={`${id}-desc`} className={error ? "text-xs text-danger" : "text-xs text-ink-muted"}>{error ?? f.hint}</p>
        )}
        {control}
      </fieldset>
    );
  }
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>
        {f.label}
        {f.required && !(f.type === "image" && isEdit) && <span className="text-danger"> *</span>}
      </Label>
      {control}
      {(error || f.hint) && (
        <p id={`${id}-desc`} className={error ? "text-xs text-danger" : "text-xs text-ink-muted"}>{error ?? f.hint}</p>
      )}
    </div>
  );
}
