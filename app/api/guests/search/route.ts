import { INVITED_GUESTS_CONTENT } from "@/content/rakernas";
import { avatarPublicUrl } from "@/lib/avatar";
import { checkAdminScope } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import * as supabaseServer from "@/lib/supabase/server";
import { getTenantBySlug } from "@/lib/tenant-server";
import {
  buildGuestSearchFilter,
  GUEST_SEARCH_PAGE_SIZE,
  parseGuestSearchParams,
  type GuestSearchResponse,
} from "@/lib/guest-search";

const headers = { "Cache-Control": "no-store" };

function hasAuthCookie(request: Request): boolean {
  const cookie = request.headers.get("cookie") ?? "";
  return /(?:^|;\s*)sb-[^=]+-auth-token/.test(cookie);
}

async function getGuestAvatars(ids: string[], signal: AbortSignal) {
  const avatars = new Map<string, string | null>();
  if (ids.length === 0) return avatars;

  try {
    const { data, error } = await createAdminClient()
      .from("profiles")
      .select("id, avatar_url")
      .in("id", ids)
      .not("nama", "is", null)
      .abortSignal(AbortSignal.any([signal, AbortSignal.timeout(2_500)]));

    if (!error) {
      for (const profile of data ?? []) {
        avatars.set(profile.id, avatarPublicUrl(profile.avatar_url));
      }
    }
  } catch {
    // A missing avatar should not prevent the search results from loading.
  }
  return avatars;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const params = parseGuestSearchParams(url.searchParams);
  if (!params) {
    return Response.json({ message: INVITED_GUESTS_CONTENT.invalidRequest }, { status: 400, headers });
  }

  const daerahParam = url.searchParams.get("daerah")?.trim().toLowerCase() || null;

  try {
    const tenant = await getTenantBySlug(daerahParam);
    if (!tenant) {
      return Response.json(
        { guests: [], total: 0, page: params.page, pageSize: GUEST_SEARCH_PAGE_SIZE } satisfies GuestSearchResponse,
        { headers }
      );
    }

    if (hasAuthCookie(request) && typeof supabaseServer.createClient === "function") {
      const authClient = await supabaseServer.createClient();
      const scope = await checkAdminScope(authClient);
      const allowed =
        scope.allowedTenantSlugs && scope.allowedTenantSlugs.length > 0
          ? scope.allowedTenantSlugs
          : scope.tenantSlug
            ? [scope.tenantSlug]
            : [];
      if (scope.user && !scope.isSuperAdmin && allowed.length > 0 && !allowed.includes(tenant.slug)) {
        return Response.json(
          { message: "Akses ditolak. Anda hanya dapat melihat peserta di wilayah Anda sendiri." },
          { status: 403, headers }
        );
      }
    }

    const supabase = supabaseServer.createPublicServerClient();
    const start = (params.page - 1) * GUEST_SEARCH_PAGE_SIZE;
    const { data, count, error } = await supabase
      .from("tenant_public_profiles")
      .select("id, nama, perwakilan_daerah, jabatan", { count: "exact" })
      .eq("tenant_id", tenant.id)
      .or(buildGuestSearchFilter(params.query))
      .order("nama", { ascending: true })
      .order("id", { ascending: true })
      .range(start, start + GUEST_SEARCH_PAGE_SIZE - 1)
      .abortSignal(AbortSignal.any([request.signal, AbortSignal.timeout(10_000)]));

    if (error) throw error;

    const guests = data ?? [];
    const avatars = await getGuestAvatars(guests.map((guest) => guest.id), request.signal);
    const response: GuestSearchResponse = {
      guests: guests.map((guest) => ({
        id: guest.id,
        nama: guest.nama,
        perwakilan_daerah: guest.perwakilan_daerah,
        jabatan: guest.jabatan ?? null,
        avatarUrl: avatars.get(guest.id) ?? null,
      })),
      total: count ?? 0,
      page: params.page,
      pageSize: GUEST_SEARCH_PAGE_SIZE,
    };
    return Response.json(response, { headers });
  } catch {
    return Response.json(
      { message: INVITED_GUESTS_CONTENT.errorDescription },
      { status: 503, headers },
    );
  }
}
