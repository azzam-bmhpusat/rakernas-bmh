import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { getAdminContext, type AdminContext } from "@/lib/auth/admin-context";

/** Wajib admin (sama seperti /pengaturan); bukan admin -> login admin. */
export async function requireAdminPage(): Promise<AdminContext> {
  await connection();
  const ctx = await getAdminContext();
  if (!ctx) redirect("/admin/login");
  return ctx;
}

export function KontenHeader({
  title,
  description,
  publicHref,
  publicLabel = "Halaman Publik",
  tenantName,
  action,
}: {
  title: string;
  description: string;
  publicHref: string;
  publicLabel?: string;
  tenantName?: string;
  action?: React.ReactNode;
}) {
  return (
    <header className="flex flex-col gap-3.5 sm:flex-row sm:items-end sm:justify-between">
      <div className="space-y-1">
        <p className="text-[11px] font-bold tracking-wider text-brand-green-text uppercase">
          Kelola Konten{tenantName ? ` • ${tenantName}` : ""}
        </p>
        <h1 className="font-heading text-2xl font-bold text-primary sm:text-[28px]">{title}</h1>
        <p className="hidden text-sm text-ink-muted sm:block">{description}</p>
      </div>
      <div className="flex items-center gap-2 sm:gap-2.5">
        {action}
        <Link
          href={publicHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-line bg-white px-3.5 text-xs font-semibold text-primary shadow-2xs transition-colors hover:bg-secondary sm:order-first sm:h-[42px] sm:px-4 sm:text-sm"
        >
          <span className="hidden sm:inline">{publicLabel}</span>
          <ExternalLink className="size-4 text-brand-green-text" aria-hidden="true" />
        </Link>
      </div>
    </header>
  );
}
