"use client";

import { useActionState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AlertCircle, Info, Loader2, LogIn } from "lucide-react";
import { loginUser, type LoginResult } from "@/app/(site)/login/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";

const PREFILL_KEY = "login-prefill-password";

/** Dipanggil setelah kirim /form: kata sandi awal diisikan otomatis di halaman login (sekali pakai, tidak lewat URL). */
export function savePrefillPassword(password?: string) {
  try {
    if (password) sessionStorage.setItem(PREFILL_KEY, password);
    else sessionStorage.removeItem(PREFILL_KEY);
  } catch {}
}

/** Keterangan akun BMH, dipakai semua form login (peserta dan admin). */
export function BmhAccountNote() {
  return (
    <p className="flex items-start gap-2.5 rounded-xl border border-line bg-secondary p-3.5 text-xs leading-relaxed text-ink">
      <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
      <span>
        Masuk dengan email <span className="font-semibold text-primary">@bmh.or.id</span> untuk mendapatkan semua akses
        informasi penting
      </span>
    </p>
  );
}

export function LoginForm({
  next,
  defaultEmail,
}: {
  next?: string;
  defaultEmail?: string;
}) {
  const router = useRouter();
  const [state, formAction, isPending] = useActionState<LoginResult | null, FormData>(loginUser, null);
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(PREFILL_KEY);
      const input = document.getElementById("password");
      if (saved && input instanceof HTMLInputElement) {
        sessionStorage.removeItem(PREFILL_KEY);
        input.value = saved;
      }
    } catch {}
  }, []);
  const error = state?.error;

  useEffect(() => {
    if (state?.success) {
      toast.success("Login berhasil!");
      router.push(state.next ?? "/profile");
      router.refresh();
    }
  }, [state, router]);

  return (
    <div className="space-y-4">
      <BmhAccountNote />
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs leading-relaxed text-danger"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form action={formAction} className="space-y-4">
        {next ? <input type="hidden" name="next" value={next} /> : null}

        <div className="space-y-1.5">
          <Label htmlFor="email" className="text-xs font-semibold text-primary">
            Email
          </Label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            defaultValue={defaultEmail}
            placeholder="nama@bmh.or.id"
            className="h-11 rounded-xl border-line"
            disabled={isPending}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="password" className="text-xs font-semibold text-primary">
            Kata Sandi
          </Label>
          <PasswordInput
            id="password"
            name="password"
            autoComplete="current-password"
            required
            autoFocus={!!defaultEmail}
            placeholder="••••••••"
            className="h-11 rounded-xl border-line"
            disabled={isPending}
          />
        </div>

        <Button
          type="submit"
          variant="brand"
          size="xl"
          disabled={isPending}
          className="w-full justify-between gap-3 py-1.5 pr-1.5 pl-6 text-left"
        >
          <span>{isPending ? "Memverifikasi..." : "Masuk"}</span>
          <span aria-hidden="true" className="flex size-[38px] shrink-0 items-center justify-center rounded-full bg-brand-gold text-brand-green-night">
            {isPending ? <Loader2 className="size-[18px] animate-spin" /> : <LogIn className="size-[18px]" />}
          </span>
        </Button>
      </form>

      <p className="text-center text-xs leading-relaxed text-ink-muted">
        Dengan masuk, Anda menyetujui{" "}
        <Link href="/kebijakan-privasi" className="font-medium text-primary underline underline-offset-4">
          Kebijakan Privasi
        </Link>
        .
      </p>
    </div>
  );
}
