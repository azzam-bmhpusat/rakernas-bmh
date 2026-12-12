import { type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { checkAdmin } from "@/lib/auth/admin";
import { getAdminContext } from "@/lib/auth/admin-context";
import { loadUsers } from "@/lib/user-list";
import { ALL_JABATAN, KAMAR_FILTERS, KEHADIRAN_FILTERS, filterUsers } from "@/lib/user-row";
import { USER_ROLES } from "@/lib/user-schema";
import type { UserExportScope } from "@/lib/user-export";
import {
  buildBulkUserQrFilename,
  buildSingleUserQrFilename,
  buildSingleUserQrPng,
  buildUsersQrPdf,
  buildUsersQrZip,
} from "@/lib/user-qr-export";

const querySchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("single"),
    userId: z.uuid("ID pengguna tidak valid."),
  }),
  z.object({
    mode: z.literal("all"),
    format: z.enum(["pdf", "zip"]).default("pdf"),
  }),
  z.object({
    mode: z.literal("filter"),
    format: z.enum(["pdf", "zip"]).default("pdf"),
    status: z.enum(["all", "inactive", ...USER_ROLES]).default("all"),
    jabatan: z.string().trim().max(200).default(ALL_JABATAN),
    kehadiran: z.enum(KEHADIRAN_FILTERS).default("all"),
    kamar: z.enum(KAMAR_FILTERS).default("all"),
    tenant: z.string().trim().max(100).default("all"),
    q: z.string().trim().max(200).default(""),
  }),
]);

function jsonError(status: number, error: string) {
  return Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { user, isAdmin } = await checkAdmin(supabase);
  if (!user) return jsonError(401, "Akses ditolak. Silakan login sebagai admin.");
  if (!isAdmin) return jsonError(403, "Akses ditolak. Akun ini bukan admin.");

  const ctx = await getAdminContext({ allowAllScope: true });
  if (!ctx) return jsonError(403, "Akses ditolak. Akun ini bukan admin.");

  const parsed = querySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams.entries()));
  if (!parsed.success) return jsonError(400, "Parameter unduh QR tidak valid.");
  const query = parsed.data;

  const users = await loadUsers({ tenantId: ctx.activeTenantId });
  if (!users) return jsonError(500, "Gagal memuat daftar pengguna.");

  try {
    if (query.mode === "single") {
      const target = users.find((u) => u.id === query.userId);
      if (!target) return jsonError(404, "Pengguna tidak ditemukan di wilayah ini.");
      const png = await buildSingleUserQrPng(target);
      return new Response(new Uint8Array(png), {
        status: 200,
        headers: {
          "Content-Type": "image/png",
          "Content-Disposition": `attachment; filename="${buildSingleUserQrFilename(target)}"`,
          "Content-Length": String(png.byteLength),
          "Cache-Control": "no-store",
        },
      });
    }

    const scope: UserExportScope =
      query.mode === "all"
        ? { kind: "all" }
        : {
            kind: "filter",
            filter: {
              status: query.status,
              jabatan: query.jabatan || ALL_JABATAN,
              q: query.q,
              kehadiran: query.kehadiran,
              kamar: query.kamar,
              tenant: ctx.isAllScope ? query.tenant : "all",
            },
          };

    const rows = scope.kind === "all" ? users : filterUsers(users, scope.filter);
    const generatedAt = new Date();
    const buffer =
      query.format === "zip"
        ? await buildUsersQrZip(rows)
        : await buildUsersQrPdf(scope, rows, generatedAt);

    return new Response(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": query.format === "zip" ? "application/zip" : "application/pdf",
        "Content-Disposition": `attachment; filename="${buildBulkUserQrFilename(scope, query.format, generatedAt)}"`,
        "Content-Length": String(buffer.byteLength),
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("Error ekspor QR manajemen user:", err);
    return jsonError(500, "Gagal membuat QR Code. Silakan coba lagi.");
  }
}
