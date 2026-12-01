"use client";

import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import { Link2, MessageCircle, Share2 } from "lucide-react";
import { cn } from "cn";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const SITE_LABEL = "Rakernas BMH 2027";

const noopSubscribe = () => () => {};
const canNativeShare = () => typeof navigator !== "undefined" && typeof navigator.share === "function";

const triggerClass = {
  dark: "border-white/25 bg-white/10 text-white hover:bg-white/20 focus-visible:ring-white/60 data-popup-open:bg-white/20",
  light: "border-line bg-white text-primary hover:bg-secondary focus-visible:ring-ring data-popup-open:bg-secondary dark:bg-card",
} as const;

const itemClass =
  "flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-3 text-sm font-medium text-ink focus:bg-secondary focus:text-primary";

/** Tombol bagikan: share sheet bawaan perangkat bila ada, selain itu menu Salin tautan / WhatsApp. */
export function ShareButton({
  title,
  path,
  variant = "light",
  className,
}: {
  title: string;
  path: string;
  variant?: keyof typeof triggerClass;
  className?: string;
}) {
  const nativeShare = useSyncExternalStore(noopSubscribe, canNativeShare, () => false);
  const url = () => `${window.location.origin}${path}`;
  const text = `${title} · ${SITE_LABEL}`;
  const buttonClass = cn(
    "inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border px-3.5 text-sm font-semibold transition-colors outline-none focus-visible:ring-2",
    triggerClass[variant],
    className
  );
  const label = `Bagikan halaman ${title}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url());
      toast.success("Tautan disalin.");
    } catch {
      toast.error("Tidak dapat menyalin. Salin dari bilah alamat.");
    }
  };

  if (nativeShare) {
    const share = async () => {
      try {
        await navigator.share({ title: text, text, url: url() });
      } catch (err) {
        // Dibatalkan pengguna: diam. Gagal lainnya: salin tautan sebagai cadangan.
        if (!(err instanceof DOMException && err.name === "AbortError")) await copy();
      }
    };
    return (
      <button type="button" onClick={share} aria-label={label} className={buttonClass}>
        <Share2 className="size-4" aria-hidden />
        Bagikan
      </button>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<button type="button" aria-label={label} className={buttonClass} />}>
        <Share2 className="size-4" aria-hidden />
        Bagikan
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={6} className="w-56 rounded-xl border border-line bg-popover p-1.5 shadow-lg">
        <DropdownMenuItem className={itemClass} onClick={copy}>
          <Link2 className="size-4" aria-hidden />
          Salin tautan
        </DropdownMenuItem>
        <DropdownMenuItem
          className={itemClass}
          onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`${text}\n${url()}`)}`, "_blank", "noopener,noreferrer")}
        >
          <MessageCircle className="size-4" aria-hidden />
          Bagikan ke WhatsApp
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
