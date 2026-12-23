"use client";

import { useState, useTransition } from "react";
import { AlertTriangle, Link2, Loader2, Trash2 } from "lucide-react";
import { cn } from "cn";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  bulkDeleteUsersAction,
  type BulkDeleteUsersResult,
} from "@/app/(admin)/manajemen-user/actions";
import {
  BULK_DELETE_CONFIRM_PHRASE,
  BULK_DELETE_CONFIRM_THRESHOLD,
  ROLE_LABEL,
} from "@/lib/user-schema";
import type { UserRow } from "@/lib/user-row";

const MAX_PREVIEW_USERS = 50;

interface BulkDeleteUsersDialogProps {
  open: boolean;
  users: UserRow[];
  activeTenantId?: string;
  activeTenantName?: string;
  onClose: () => void;
  onCompleted: (result: BulkDeleteUsersResult) => void;
}

export function BulkDeleteUsersDialog({
  open,
  users,
  activeTenantId,
  activeTenantName,
  onClose,
  onCompleted,
}: BulkDeleteUsersDialogProps) {
  const [confirmText, setConfirmText] = useState("");
  const [result, setResult] = useState<BulkDeleteUsersResult | null>(null);
  const [snapshotMap, setSnapshotMap] = useState<Map<string, UserRow>>(() => new Map());
  const [isPending, startTransition] = useTransition();

  const needsPhrase = users.length >= BULK_DELETE_CONFIRM_THRESHOLD;
  const phraseOk = !needsPhrase || confirmText.trim() === BULK_DELETE_CONFIRM_PHRASE;
  const canSubmit = users.length > 0 && phraseOk && !isPending;
  const previewUsers = users.slice(0, MAX_PREVIEW_USERS);
  const remainingCount = Math.max(0, users.length - MAX_PREVIEW_USERS);
  const adminCount = users.filter((u) => u.role === "admin").length;
  const linkedCount = users.filter((u) => u.isLinkedMember).length;
  const hardDeleteCount = users.length - linkedCount;
  const allLinked = linkedCount > 0 && hardDeleteCount === 0;
  const mixedMode = linkedCount > 0 && hardDeleteCount > 0;
  const tenantLabel = activeTenantName ?? "wilayah ini";

  const dialogTitle = result
    ? "Hasil Hapus Massal"
    : allLinked
      ? `Lepas ${linkedCount} keanggotaan dari ${tenantLabel}?`
      : mixedMode
        ? `Proses ${users.length} akun terpilih?`
        : `Hapus ${users.length} akun pengguna?`;

  const confirmButtonLabel = isPending
    ? allLinked
      ? "Melepas…"
      : "Memproses…"
    : allLinked
      ? `Ya, lepas ${linkedCount} keanggotaan`
      : mixedMode
        ? `Ya, proses ${users.length} akun`
        : `Ya, hapus ${users.length} akun`;

  const close = () => {
    if (isPending) return;
    setConfirmText("");
    setResult(null);
    setSnapshotMap(new Map());
    onClose();
  };

  const handleConfirm = () => {
    if (!canSubmit) return;
    const targetIds = users.map((u) => u.id);
    const snapshot = new Map(users.map((u) => [u.id, u]));
    setSnapshotMap(snapshot);

    startTransition(async () => {
      const res = await bulkDeleteUsersAction({
        ids: targetIds,
        ...(needsPhrase ? { confirmPhrase: confirmText } : {}),
        ...(activeTenantId ? { tenantId: activeTenantId } : {}),
      });
      onCompleted(res);
      if (res.success && res.failed.length === 0) {
        setConfirmText("");
        setResult(null);
        setSnapshotMap(new Map());
        onClose();
      } else {
        setResult(res);
      }
    });
  };

  const totalSucceeded = (result?.deletedIds.length ?? 0) + (result?.unlinkedIds.length ?? 0);

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !nextOpen && close()}>
      <DialogContent className="max-h-[90svh] max-w-lg overflow-y-auto rounded-2xl p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-heading text-lg font-bold text-danger">
            <AlertTriangle className="size-5 shrink-0" aria-hidden="true" />
            {dialogTitle}
          </DialogTitle>
          <DialogDescription className="text-xs leading-relaxed text-ink-muted">
            {result ? (
              <>
                <strong className="text-primary tabular-nums">{result.deletedIds.length}</strong> dihapus
                {result.unlinkedIds.length > 0 && (
                  <>
                    , <strong className="text-brand-gold-text tabular-nums">{result.unlinkedIds.length}</strong>{" "}
                    dilepas
                  </>
                )}
                , <strong className="text-danger tabular-nums">{result.failed.length}</strong> gagal.
                {result.error && totalSucceeded === 0 && (
                  <span className="mt-1 block text-danger">{result.error}</span>
                )}
              </>
            ) : allLinked ? (
              <>
                <strong className="text-ink tabular-nums">{linkedCount}</strong> keanggotaan tautan akan
                dicabut dari <strong className="text-ink">{tenantLabel}</strong>. Akun dan data di wilayah
                asal tetap aktif.
                {adminCount > 0 && (
                  <>
                    {" "}Termasuk <strong className="text-brand-gold-text tabular-nums">{adminCount}</strong>{" "}
                    peran Admin.
                  </>
                )}
              </>
            ) : mixedMode ? (
              <>
                <strong className="text-danger tabular-nums">{hardDeleteCount}</strong> akun asal akan{" "}
                <strong className="text-danger">dihapus permanen</strong>, dan{" "}
                <strong className="text-brand-gold-text tabular-nums">{linkedCount}</strong> akun tautan akan{" "}
                <strong className="text-ink">dilepas dari {tenantLabel}</strong> (akun asal tetap aktif).
                {adminCount > 0 && (
                  <>
                    {" "}Termasuk <strong className="text-brand-gold-text tabular-nums">{adminCount}</strong>{" "}
                    akun Admin.
                  </>
                )}
              </>
            ) : (
              <>
                Anda akan menghapus <strong className="text-ink tabular-nums">{users.length}</strong> akun
                pengguna terpilih secara permanen.
                {adminCount > 0 && (
                  <>
                    {" "}Termasuk <strong className="text-brand-gold-text tabular-nums">{adminCount}</strong>{" "}
                    akun Admin.
                  </>
                )}
              </>
            )}
          </DialogDescription>
        </DialogHeader>

        {result ? (
          result.failed.length > 0 && (
            <div className="max-h-60 overflow-auto rounded-xl border border-line">
              <Table>
                <TableHeader className="bg-surface">
                  <TableRow className="border-line">
                    <TableHead className="text-xs font-bold text-ink-muted">Email</TableHead>
                    <TableHead className="text-xs font-bold text-ink-muted">Alasan</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {result.failed.map((item) => {
                    const user = snapshotMap.get(item.id);
                    return (
                      <TableRow key={item.id} className="border-line">
                        <TableCell className="align-top text-xs whitespace-normal break-all text-ink">
                          {user ? (
                            <span>
                              <span className="font-semibold text-primary">
                                {user.profile.nama ?? user.profile.nama_google ?? user.email}
                              </span>
                              {user.profile.nama && (
                                <span className="block text-[11px] text-ink-muted">{user.email}</span>
                              )}
                            </span>
                          ) : (
                            <span className="font-mono">{item.id}</span>
                          )}
                        </TableCell>
                        <TableCell className="align-top text-xs whitespace-normal text-danger">
                          {item.error}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )
        ) : (
          <div className="space-y-3">
            <ul
              className="max-h-48 divide-y divide-line overflow-y-auto rounded-xl border border-line text-xs"
              aria-label="Daftar akun yang akan diproses"
            >
              {previewUsers.map((u) => (
                <li key={u.id} className="flex items-center justify-between gap-2 px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-primary">
                      {u.profile.nama ?? u.profile.nama_google ?? u.email}
                    </p>
                    <p className="truncate text-[11px] text-ink-muted">{u.email}</p>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
                    {u.isLinkedMember && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-brand-gold/40 bg-gold-50 px-2 py-0.5 text-[10px] font-semibold text-brand-gold-text">
                        <Link2 className="size-2.5 shrink-0" aria-hidden="true" />
                        Tautan · Dilepas
                      </span>
                    )}
                    <span
                      className={cn(
                        "rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                        u.role === "admin"
                          ? "border-primary/25 bg-primary text-white"
                          : "border-line bg-surface text-ink-muted"
                      )}
                    >
                      {ROLE_LABEL[u.role]}
                    </span>
                  </div>
                </li>
              ))}
              {remainingCount > 0 && (
                <li className="bg-surface px-3 py-2 text-center font-medium text-ink-muted tabular-nums">
                  ...dan {remainingCount} pengguna lainnya
                </li>
              )}
            </ul>

            <div className="flex gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden="true" />
              <p className="leading-relaxed">
                {allLinked ? (
                  <>
                    Keanggotaan dan penempatan kamar hotel di <strong>{tenantLabel}</strong> akan dicabut.
                    Akun serta data di wilayah asal <strong>tetap aman dan aktif</strong>. Admin aktif
                    terakhir di wilayah ini akan otomatis dilewati.
                  </>
                ) : (
                  <>
                    {mixedMode ? (
                      <>
                        Akun asal, data profil, dan penempatan kamar hotel akan{" "}
                        <strong>dihapus permanen</strong> (tidak dapat dibatalkan), sedangkan akun tautan
                        hanya dicabut keanggotaannya dari <strong>{tenantLabel}</strong>.
                      </>
                    ) : (
                      <>
                        Akun, data profil, dan penempatan kamar hotel akan{" "}
                        <strong>dihapus permanen</strong> dan tidak dapat dibatalkan.
                      </>
                    )}{" "}
                    Riwayat absensi tetap tersimpan tanpa tautan akun. Admin aktif terakhir pada setiap
                    wilayah akan otomatis dilewati.
                  </>
                )}
              </p>
            </div>

            {needsPhrase && (
              <div className="space-y-1.5">
                <Label htmlFor="bulk-delete-confirm" className="text-xs font-semibold text-ink">
                  Ketik <strong className="font-mono text-danger">{BULK_DELETE_CONFIRM_PHRASE}</strong> untuk
                  mengonfirmasi {allLinked ? "pelepasan" : "penghapusan"} {users.length} akun
                </Label>
                <Input
                  id="bulk-delete-confirm"
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  autoComplete="off"
                  placeholder={BULK_DELETE_CONFIRM_PHRASE}
                  disabled={isPending}
                  className="h-11 rounded-xl border-line font-mono text-sm focus-visible:ring-ring"
                />
              </div>
            )}
          </div>
        )}

        <DialogFooter className="mx-0 mb-0 rounded-none border-0 bg-transparent p-0 pt-2 *:[button]:w-full sm:*:[button]:w-auto">
          {result ? (
            <Button type="button" variant="outline" className="h-11 rounded-xl" onClick={close}>
              Tutup
            </Button>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                className="h-11 rounded-xl"
                onClick={close}
                disabled={isPending}
              >
                Batal
              </Button>
              <Button
                type="button"
                variant="destructive-solid"
                className="h-11 gap-2 rounded-xl"
                onClick={handleConfirm}
                disabled={!canSubmit}
              >
                {isPending ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Trash2 className="size-4" aria-hidden="true" />
                )}
                {confirmButtonLabel}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
