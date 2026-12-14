"use client";

import { AdminPage } from "@/components/motion/admin-motion";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeft, Loader2, Save } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Field, type ContentRowData } from "@/components/admin/content-manager";
import { CONTENT_KINDS, rowToFormValues } from "@/lib/content/admin-config";
import type { ContentResult, FieldErrors } from "@/lib/content/schema";
import { saveContent } from "@/app/(admin)/kelola-konten/actions";

interface NotulaFormProps {
  initialRow?: ContentRowData | null;
  backHref?: string;
  tenantName?: string;
}

/** Form halaman penuh (bukan dialog) untuk membuat atau menyunting Notula Rapat. */
export function NotulaForm({
  initialRow = null,
  backHref = "/kelola-konten/notula-rapat",
  tenantName,
}: NotulaFormProps) {
  const cfg = CONTENT_KINDS.notula;
  const router = useRouter();
  const initial = initialRow ? rowToFormValues(initialRow) : {};
  const [errors, setErrors] = useState<FieldErrors>({});
  const [isPending, startTransition] = useTransition();

  const metaFields = cfg.fields.filter((f) => f.type !== "sesi");
  const sesiField = cfg.fields.find((f) => f.type === "sesi");

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    if (initialRow) fd.set("id", String(initialRow.id));

    startTransition(async () => {
      const res: ContentResult = await saveContent("notula", fd);
      if (!res.success) {
        setErrors(res.fieldErrors ?? {});
        toast.error(res.error);
        return;
      }
      toast.success(initialRow ? "Notula rapat diperbarui." : "Notula rapat ditambahkan.");
      router.push(backHref);
      router.refresh();
    });
  };

  return (
    <AdminPage className="min-w-0 w-full space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          {tenantName && (
            <p className="text-xs font-semibold tracking-wider text-brand-green-text uppercase">
              {tenantName}
            </p>
          )}
          <h1 className="font-heading text-2xl font-bold text-primary">
            {initialRow ? "Edit Notula Rapat" : "Buat Notula Rapat Baru"}
          </h1>
          <p className="text-sm text-ink-muted">
            Catat informasi rapat, daftar narasumber, dan isi pembahasan secara lengkap.
          </p>
        </div>
        <Link
          href={backHref}
          className={buttonVariants({ variant: "outline", className: "h-10 gap-2 rounded-xl" })}
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Kembali ke Daftar Notula
        </Link>
      </div>

      <form onSubmit={submit} className="space-y-6" noValidate>
        <Card className="rounded-3xl border-line bg-white shadow-sm">
          <CardHeader>
            <CardTitle className="font-heading text-base font-bold text-primary">
              Informasi Rapat
            </CardTitle>
            <CardDescription className="text-xs text-ink-muted">
              Lengkapi identitas rapat, jadwal pelaksanaan, notulis, serta tautan dokumen bila ada.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {metaFields.map((f) => (
              <div
                key={f.name}
                className={f.name === "judul" || f.name === "driveUrl" ? "sm:col-span-2" : undefined}
              >
                <Field
                  field={f}
                  defaultValue={initial[f.name] ?? ""}
                  error={errors[f.name]}
                  isEdit={Boolean(initialRow)}
                />
              </div>
            ))}
          </CardContent>
        </Card>

        {sesiField && (
          <Card className="rounded-3xl border-line bg-white shadow-sm">
            <CardHeader>
              <CardTitle className="font-heading text-base font-bold text-primary">
                Narasumber &amp; Pembahasan
              </CardTitle>
              <CardDescription className="text-xs text-ink-muted">
                Tambahkan setiap narasumber beserta tema dan poin pembahasan rapat.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Field
                field={sesiField}
                defaultValue={initial[sesiField.name] ?? ""}
                error={errors[sesiField.name]}
                isEdit={Boolean(initialRow)}
              />
            </CardContent>
          </Card>
        )}

        <div className="flex flex-wrap items-center justify-end gap-3">
          <Link
            href={backHref}
            className={buttonVariants({ variant: "outline", className: "h-11 rounded-xl px-5" })}
          >
            Batal
          </Link>
          <Button type="submit" className="h-11 gap-2 rounded-xl px-6" disabled={isPending}>
            {isPending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="size-4" aria-hidden="true" />
            )}
            {initialRow ? "Simpan Perubahan" : "Simpan Notula"}
          </Button>
        </div>
      </form>
    </AdminPage>
  );
}
