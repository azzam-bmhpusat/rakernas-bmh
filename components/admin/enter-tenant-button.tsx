"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { switchAdminTenantAction } from "@/app/(admin)/kelola-daerah/actions";

export function EnterTenantButton({
  slug,
  nama,
  href = "/dashboard",
  label = "Masuk",
}: {
  slug: string;
  nama: string;
  href?: string;
  label?: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  return (
    <Button
      size="sm"
      variant="outline"
      disabled={isPending}
      onClick={() => {
        startTransition(async () => {
          const res = await switchAdminTenantAction(slug);
          if (!res.success) {
            toast.error(res.error ?? "Gagal berpindah daerah.");
            return;
          }
          toast.success(`Berpindah ke ${nama}`);
          router.push(href);
          router.refresh();
        });
      }}
      className="h-8 gap-1.5 rounded-xl border-brand-green/30 bg-green-100/50 px-3 text-xs font-semibold text-primary hover:bg-green-100"
    >
      <span>{label}</span>
      {isPending ? (
        <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
      ) : (
        <ArrowRight className="size-3.5" aria-hidden="true" />
      )}
    </Button>
  );
}
