"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import {
  ExternalLink,
  FileText,
  Link2,
  Loader2,
  Presentation,
  Upload,
  X,
} from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CONTENT_KINDS, rowToFormValues, type FieldColSpan } from "@/lib/content/admin-config";
import {
  MATERI_BUCKET,
  MATERI_FILE_ACCEPT,
  detectMateriFileMeta,
  formatFileSizeId,
  materiFileError,
  materiFileUrl,
  materiSchema,
  type ContentResult,
  type FieldErrors,
  type MateriSourceType,
} from "@/lib/content/schema";
import { createMateriUploadUrl, saveContent } from "@/app/(admin)/kelola-konten/actions";
import { createClient } from "@/lib/supabase/client";

type MateriRowLike = Record<string, unknown> & { id: number };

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

export function MateriFormDialog({
  row,
  onClose,
  onSaved,
}: {
  row: MateriRowLike | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const cfg = CONTENT_KINDS.materi;
  const initial = row ? rowToFormValues(row) : {};
  const existingFilePath = initial.filePath?.trim() || "";
  const existingFileName = initial.fileName?.trim() || existingFilePath.split("/").pop() || "File materi";
  const existingFormat = (initial.format || "").toUpperCase();
  const existingFileUrl = existingFilePath ? materiFileUrl(existingFilePath) : null;

  const [sourceType, setSourceType] = useState<MateriSourceType>(() => {
    if (!row) return "upload";
    return initial.sourceType === "upload" && existingFilePath ? "upload" : "link";
  });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [linkUrl, setLinkUrl] = useState<string>(() => initial.driveUrl ?? "");
  const [isDragging, setIsDragging] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busyStage, setBusyStage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isBusy = busyStage !== null;
  const selectedMeta = selectedFile ? detectMateriFileMeta(selectedFile.name, selectedFile.type) : null;

  const handlePickedFile = (file: File | null) => {
    if (!file) return;
    const err = materiFileError(file);
    if (err) {
      setErrors((prev) => ({ ...prev, filePath: err }));
      toast.error(err);
      return;
    }
    setErrors((prev) => {
      const next = { ...prev };
      delete next.filePath;
      return next;
    });
    setSelectedFile(file);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isBusy) return;

    const formEl = e.currentTarget;
    const fd = new FormData(formEl);
    if (row) fd.set("id", String(row.id));

    const baseInput = {
      judul: String(fd.get("judul") ?? ""),
      pemateri: String(fd.get("pemateri") ?? ""),
      jabatan: String(fd.get("jabatan") ?? ""),
      sesi: String(fd.get("sesi") ?? ""),
      tanggal: String(fd.get("tanggal") ?? ""),
      waktu: String(fd.get("waktu") ?? ""),
      deskripsi: String(fd.get("deskripsi") ?? ""),
    };

    if (sourceType === "upload") {
      if (!selectedFile && !existingFilePath) {
        const msg = "Unggah file materi PDF, PPT, atau PPTX terlebih dahulu.";
        setErrors({ filePath: msg });
        toast.error(msg);
        return;
      }
      if (selectedFile) {
        const fileErr = materiFileError(selectedFile);
        if (fileErr) {
          setErrors({ filePath: fileErr });
          toast.error(fileErr);
          return;
        }
        // Validasi metadata lebih dulu sebelum upload file besar ke Storage.
        const metaCheck = materiSchema.safeParse({
          ...baseInput,
          sourceType: "upload",
          filePath: `check/materi/${selectedFile.name}`,
          fileName: selectedFile.name,
          ukuran: formatFileSizeId(selectedFile.size),
        });
        if (!metaCheck.success) {
          const nextErrors: FieldErrors = {};
          for (const issue of metaCheck.error.issues) {
            const key = String(issue.path[0] ?? "form");
            nextErrors[key] ??= issue.message;
          }
          setErrors(nextErrors);
          toast.error("Periksa kembali isian form.");
          return;
        }

        setErrors({});
        setBusyStage("Mengunggah file…");
        try {
          const signed = await createMateriUploadUrl({
            fileName: selectedFile.name,
            fileSize: selectedFile.size,
            contentType: selectedFile.type,
          });
          if (!signed.success) {
            setBusyStage(null);
            toast.error(signed.error);
            return;
          }

          const uploadFile = new File([selectedFile], selectedFile.name, {
            type: signed.contentType,
          });
          const supabase = createClient();
          const { error: uploadError } = await supabase.storage
            .from(MATERI_BUCKET)
            .uploadToSignedUrl(signed.path, signed.token, uploadFile, {
              contentType: signed.contentType,
              cacheControl: "31536000",
            });

          if (uploadError) {
            setBusyStage(null);
            const msg = "Gagal mengunggah file ke server penyimpanan. Coba lagi.";
            setErrors({ filePath: msg });
            toast.error(msg);
            return;
          }

          fd.set("sourceType", "upload");
          fd.set("filePath", signed.path);
          fd.set("fileName", signed.fileName);
          fd.set("ukuran", signed.ukuran);
          fd.set("uploadedNewFile", "true");
          fd.set("driveUrl", "");
        } catch {
          setBusyStage(null);
          toast.error("Terjadi kesalahan saat mengunggah file.");
          return;
        }
      } else {
        fd.set("sourceType", "upload");
        fd.set("filePath", existingFilePath);
        fd.set("fileName", existingFileName);
        fd.set("ukuran", initial.ukuran ?? "");
        fd.set("uploadedNewFile", "false");
        fd.set("driveUrl", "");
      }
    } else {
      const cleanUrl = linkUrl.trim();
      const linkCheck = materiSchema.safeParse({
        ...baseInput,
        sourceType: "link",
        driveUrl: cleanUrl,
      });
      if (!linkCheck.success) {
        const nextErrors: FieldErrors = {};
        for (const issue of linkCheck.error.issues) {
          const key = String(issue.path[0] ?? "form");
          nextErrors[key] ??= issue.message;
        }
        setErrors(nextErrors);
        toast.error("Periksa kembali isian form.");
        return;
      }

      setErrors({});
      fd.set("sourceType", "link");
      fd.set("driveUrl", cleanUrl);
      fd.set("filePath", "");
      fd.set("fileName", "");
      fd.set("ukuran", "");
      fd.set("uploadedNewFile", "false");
    }

    setBusyStage("Menyimpan materi…");
    try {
      const res: ContentResult = await saveContent("materi", fd);
      if (!res.success) {
        setErrors(res.fieldErrors ?? {});
        toast.error(res.error);
        setBusyStage(null);
        return;
      }
      toast.success(row ? "Perubahan disimpan." : "Materi Presentasi ditambahkan.");
      setBusyStage(null);
      onSaved();
    } catch {
      setBusyStage(null);
      toast.error("Gagal menyimpan materi.");
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !isBusy && onClose()}>
      <DialogContent className="max-h-[92svh] overflow-y-auto rounded-3xl p-5 sm:max-w-3xl sm:p-6 lg:max-w-4xl">
        <DialogHeader>
          <DialogTitle className="font-heading text-lg font-bold text-primary">
            {row ? `Edit ${cfg.singular}` : `Tambah ${cfg.singular}`}
          </DialogTitle>
          <DialogDescription className="text-xs text-ink-muted">
            Pilih sumber materi: unggah dokumen presentasi (PDF/PPT/PPTX) atau lampirkan tautan bebas.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          {/* Metadata Materi */}
          <div className="grid grid-cols-1 gap-x-4 gap-y-3 md:grid-cols-12">
            {cfg.fields.map((f) => {
              const id = `materi-field-${f.name}`;
              const err = errors[f.name];
              const defVal = initial[f.name] ?? "";
              return (
                <div
                  key={f.name}
                  className={cn("space-y-1.5", f.colSpan ? FIELD_COL_SPAN[f.colSpan] : "md:col-span-12")}
                >
                  <Label htmlFor={id}>
                    {f.label}
                    {f.required && <span className="text-danger"> *</span>}
                  </Label>
                  {f.type === "textarea" ? (
                    <Textarea
                      id={id}
                      name={f.name}
                      defaultValue={defVal}
                      rows={f.rows ?? 2}
                      placeholder={f.placeholder}
                      aria-invalid={Boolean(err) || undefined}
                      aria-describedby={err ? `${id}-err` : undefined}
                    />
                  ) : (
                    <Input
                      id={id}
                      name={f.name}
                      type={f.type === "date" ? "date" : "text"}
                      defaultValue={defVal}
                      placeholder={f.placeholder}
                      aria-invalid={Boolean(err) || undefined}
                      aria-describedby={err ? `${id}-err` : undefined}
                      className="h-11 rounded-xl"
                    />
                  )}
                  {err && (
                    <p id={`${id}-err`} className="text-xs text-danger">
                      {err}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {/* Pemilih Sumber Materi (2 Pilihan) */}
          <fieldset className="space-y-3 rounded-2xl border border-line bg-surface/60 p-4">
            <legend className="px-1 text-sm font-semibold text-primary">
              Sumber Materi <span className="text-danger">*</span>
            </legend>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2" role="radiogroup" aria-label="Pilih sumber materi">
              <button
                type="button"
                role="radio"
                aria-checked={sourceType === "upload"}
                disabled={isBusy}
                onClick={() => {
                  setSourceType("upload");
                  setErrors((prev) => {
                    const next = { ...prev };
                    delete next.driveUrl;
                    return next;
                  });
                }}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-left transition-all",
                  sourceType === "upload"
                    ? "border-primary bg-white ring-2 ring-primary/15"
                    : "border-line bg-white/70 hover:border-primary/40 hover:bg-white",
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg",
                    sourceType === "upload" ? "bg-primary text-white" : "bg-surface text-ink-muted",
                  )}
                >
                  <Upload className="size-4" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-bold text-primary">Upload Materi</span>
                  <span className="block text-xs text-ink-muted">
                    PDF, PPT, atau PPTX (maks. 50 MB)
                  </span>
                </span>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={sourceType === "link"}
                disabled={isBusy}
                onClick={() => {
                  setSourceType("link");
                  setErrors((prev) => {
                    const next = { ...prev };
                    delete next.filePath;
                    return next;
                  });
                }}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-left transition-all",
                  sourceType === "link"
                    ? "border-primary bg-white ring-2 ring-primary/15"
                    : "border-line bg-white/70 hover:border-primary/40 hover:bg-white",
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg",
                    sourceType === "link" ? "bg-primary text-white" : "bg-surface text-ink-muted",
                  )}
                >
                  <Link2 className="size-4" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-bold text-primary">Lampiran Link</span>
                  <span className="block text-xs text-ink-muted">
                    Link apa saja (Drive, Canva, YouTube, Web, dll.)
                  </span>
                </span>
              </button>
            </div>

            {sourceType === "upload" ? (
              <div className="space-y-2.5 pt-1">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={MATERI_FILE_ACCEPT}
                  disabled={isBusy}
                  className="sr-only"
                  onChange={(e) => {
                    handlePickedFile(e.target.files?.[0] ?? null);
                    e.target.value = "";
                  }}
                />

                {selectedFile && selectedMeta ? (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-brand-green/35 bg-white p-3.5">
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={cn(
                          "flex size-10 shrink-0 items-center justify-center rounded-xl",
                          selectedMeta.format === "PDF"
                            ? "bg-gold-100 text-brand-gold-text"
                            : "bg-green-100 text-brand-green-deep",
                        )}
                      >
                        {selectedMeta.format === "PDF" ? (
                          <FileText className="size-5" aria-hidden="true" />
                        ) : (
                          <Presentation className="size-5" aria-hidden="true" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-primary">{selectedFile.name}</p>
                        <p className="text-xs text-ink-muted">
                          Format: <strong className="text-ink">{selectedMeta.format}</strong> &bull; Ukuran:{" "}
                          <strong className="text-ink">{formatFileSizeId(selectedFile.size)}</strong>
                        </p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Batalkan pilihan file"
                      disabled={isBusy}
                      onClick={() => setSelectedFile(null)}
                    >
                      <X className="size-4" aria-hidden="true" />
                    </Button>
                  </div>
                ) : (
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => !isBusy && fileInputRef.current?.click()}
                    onKeyDown={(e) => {
                      if ((e.key === "Enter" || e.key === " ") && !isBusy) {
                        e.preventDefault();
                        fileInputRef.current?.click();
                      }
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (!isBusy) setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDragging(false);
                      if (!isBusy) handlePickedFile(e.dataTransfer.files?.[0] ?? null);
                    }}
                    className={cn(
                      "flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed px-4 py-6 text-center transition-colors",
                      isDragging
                        ? "border-primary bg-green-100/40"
                        : errors.filePath
                          ? "border-danger bg-red-50/40"
                          : "border-line bg-white hover:border-primary/60",
                    )}
                  >
                    <Upload className="size-5 text-brand-green-text" aria-hidden="true" />
                    <p className="text-sm font-semibold text-primary">
                      Klik untuk memilih file atau seret ke sini
                    </p>
                    <p className="text-xs text-ink-muted">
                      Mendukung PDF, PPT, dan PPTX maksimal 50 MB. Format &amp; ukuran terdeteksi otomatis.
                    </p>
                  </div>
                )}

                {existingFilePath && !selectedFile && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-white px-3.5 py-2.5 text-xs">
                    <div className="min-w-0">
                      <span className="font-semibold text-ink-muted">File tersimpan: </span>
                      <span className="font-semibold text-primary">{existingFileName}</span>
                      {existingFormat && (
                        <span className="ml-1.5 rounded bg-surface px-1.5 py-0.5 font-mono text-[10px] font-bold text-primary">
                          {existingFormat}
                        </span>
                      )}
                      {initial.ukuran && (
                        <span className="ml-1.5 text-ink-muted">({initial.ukuran})</span>
                      )}
                    </div>
                    {existingFileUrl && (
                      <a
                        href={existingFileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-brand-green-text hover:underline"
                      >
                        <span>Lihat file</span>
                        <ExternalLink className="size-3" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                )}

                {existingFilePath && (
                  <p className="text-[11px] text-ink-muted">
                    Pilih file baru jika ingin mengganti; biarkan kosong untuk mempertahankan file yang tersimpan.
                  </p>
                )}

                {errors.filePath && <p className="text-xs text-danger">{errors.filePath}</p>}
              </div>
            ) : (
              <div className="space-y-1.5 pt-1">
                <Label htmlFor="materi-field-driveUrl">
                  URL Lampiran Materi <span className="text-danger">*</span>
                </Label>
                <Input
                  id="materi-field-driveUrl"
                  type="url"
                  value={linkUrl}
                  disabled={isBusy}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="https://drive.google.com/… atau link Canva, YouTube, website, dll."
                  aria-invalid={Boolean(errors.driveUrl) || undefined}
                  aria-describedby="materi-field-driveUrl-desc"
                  className="h-11 rounded-xl bg-white"
                />
                <p
                  id="materi-field-driveUrl-desc"
                  className={errors.driveUrl ? "text-xs text-danger" : "text-xs text-ink-muted"}
                >
                  {errors.driveUrl ?? "Tempel link apa saja yang diawali https:// atau http://."}
                </p>
                {existingFilePath && (
                  <p className="text-[11px] text-brand-gold-text">
                    Catatan: menyimpan sebagai lampiran link akan menghapus file unggahan sebelumnya dari storage.
                  </p>
                )}
              </div>
            )}
          </fieldset>

          <DialogFooter className="mx-0 mb-0 rounded-none border-0 bg-transparent p-0 pt-1">
            <Button type="button" variant="outline" className="h-11 rounded-xl" onClick={onClose} disabled={isBusy}>
              Batal
            </Button>
            <Button type="submit" className="h-11 gap-2 rounded-xl" disabled={isBusy}>
              {isBusy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {busyStage ?? "Simpan"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
