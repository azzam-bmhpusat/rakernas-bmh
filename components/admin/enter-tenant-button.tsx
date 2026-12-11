"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowRightLeft, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { switchAdminTenantAction } from "@/app/(admin)/kelola-daerah/actions";

export function EnterTenantButton({
  slug,
  nama,
  href = "/dashboard",
  label = "Buka Daerah",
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
      className="h-8 gap-1.5 rounded-lg text-xs"
    >
      {isPending ? <Loader2 className="size-3.5 animate-spin" /> : <ArrowRightLeft className="size-3.5" />}
      {label}
    </Button>
  );
}
