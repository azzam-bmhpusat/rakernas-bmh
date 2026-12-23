import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { checkAdmin, checkAdminScope } from "@/lib/auth/admin";
import { isLinkPreviewBot, isOgImagePath } from "@/lib/link-preview";
import { MEMBER_TENANT_COOKIE } from "@/lib/tenant";
import { extractPublicRouteTenant, resolveTenantPublicRedirect } from "@/lib/tenant-access";

/** Halaman yang hanya untuk admin / peserta (wajib login). */
const MEMBER_PATHS = [
  "/informasi-kamar-hotel",
  "/kedatangan-peserta",
  "/publikasi/foto-galeri-kegiatan",
  "/publikasi/materi-presentasi-rakernas",
  "/publikasi/notula-rapat",
];

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          response = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const { pathname } = request.nextUrl;

  // Sesi login disegarkan di SETIAP halaman (bukan hanya rute terproteksi). Bila token disegarkan
  // dari Server Component (mis. navbar), cookie baru tidak bisa disimpan; refresh token lama lalu
  // dianggap dipakai ulang oleh Supabase dan sesi dicabut (user ter-logout sendiri).
  // Pengunjung tanpa cookie sesi dilewati tanpa panggilan jaringan.
  if (!hasSessionCookie(request)) {
    return guard(request, response, pathname, {
      user: null,
      isAdmin: false,
      isSuperAdmin: false,
      tenantSlug: null,
      allowedTenantSlugs: [],
    });
  }

  // getUser() membaca & menyegarkan token; scope tenant & admin dicek di rute admin, login, serta halaman publik ber-tenant.
  const needsScopeCheck =
    isAdminPath(pathname) ||
    pathname === "/login" ||
    pathname === "/login/" ||
    extractPublicRouteTenant(pathname, request.nextUrl.searchParams) !== null;
  const auth = needsScopeCheck
    ? await resolveAdminAuth(supabase)
    : {
        user: (await supabase.auth.getUser()).data.user,
        isAdmin: false,
        isSuperAdmin: false,
        tenantSlug: null as string | null,
        allowedTenantSlugs: [] as string[],
      };

  return guard(request, response, pathname, auth);
}

/** Memakai RPC get_my_admin_scope (dengan fallback ke checkAdmin bila mock/migrasi lama). */
async function resolveAdminAuth(supabase: Parameters<typeof checkAdmin>[0]) {
  const scope = await checkAdminScope(supabase);
  if (scope.isAdmin || scope.tenantSlug !== null) {
    return {
      user: scope.user,
      isAdmin: scope.isAdmin,
      isSuperAdmin: scope.isSuperAdmin,
      tenantSlug: scope.tenantSlug,
      allowedTenantSlugs: scope.allowedTenantSlugs,
    };
  }
  const fallback = await checkAdmin(supabase);
  return {
    ...fallback,
    isSuperAdmin: false,
    tenantSlug: null as string | null,
    allowedTenantSlugs: [] as string[],
  };
}

/** Cookie sesi Supabase: sb-<ref>-auth-token (bisa terpecah jadi .0, .1, ...). */
function hasSessionCookie(request: NextRequest) {
  return request.cookies.getAll().some((c) => c.name.startsWith("sb-") && c.name.includes("-auth-token"));
}

/** Rute admin yang wajib login sebagai admin. */
const ADMIN_PATHS = [
  "/dashboard",
  "/rekap-kehadiran",
  "/scan-absen",
  "/kelola-sesi-acara",
  "/kelola-konten",
  "/kelola-daerah",
  "/monitoring-daerah",
  "/pengaturan",
  "/manajemen-user",
  "/admin",
];

/** Cocok per segmen: "/admin" cocok "/admin" dan "/admin/qr", bukan "/administrator". */
function matchesPath(pathname: string, base: string) {
  return pathname === base || pathname.startsWith(`${base}/`);
}

function isAdminPath(pathname: string) {
  return ADMIN_PATHS.some((p) => matchesPath(pathname, p));
}

/** Rute khusus Super Admin Pusat. */
const SUPER_ADMIN_PATHS = ["/kelola-daerah", "/monitoring-daerah", "/admin/qr"];

/** Aturan akses per rute. `response` membawa cookie sesi yang baru disegarkan. */
function guard(
  request: NextRequest,
  response: NextResponse,
  pathname: string,
  {
    user,
    isAdmin,
    isSuperAdmin,
    tenantSlug,
    allowedTenantSlugs,
  }: {
    user: unknown;
    isAdmin: boolean;
    isSuperAdmin: boolean;
    tenantSlug: string | null;
    allowedTenantSlugs: string[];
  }
) {

  const isProtectedPath = isAdminPath(pathname);

  // /profile wajib login; /login untuk yang sudah login langsung ke /profile
  if (pathname === "/profile" || pathname.startsWith("/profile/")) {
    if (!user) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.search = `?next=${encodeURIComponent(pathname)}`;
      return NextResponse.redirect(loginUrl);
    }
    return response;
  }
  // Halaman khusus peserta: wajib login (role dicek di ProfileGate)
  const memberPath = MEMBER_PATHS.find((p) => pathname === p || pathname.startsWith(`${p}/`));
  if (memberPath) {
    // Pratinjau tautan: gambar OG (judul + tema saja) dan bot pratinjau boleh membaca tag OG.
    // Isi halaman tetap di dalam ProfileGate yang memeriksa sesi di server.
    if (!user && (isOgImagePath(pathname) || isLinkPreviewBot(request.headers.get("user-agent")))) {
      return response;
    }
    if (!user) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.search = `?next=${encodeURIComponent(memberPath)}`;
      return NextResponse.redirect(loginUrl);
    }
    return response;
  }
  if (pathname === "/login" || pathname === "/login/") {
    if (user) {
      const homeUrl = request.nextUrl.clone();
      homeUrl.pathname = isAdmin ? "/dashboard" : "/profile";
      homeUrl.search = "";
      return NextResponse.redirect(homeUrl);
    }
    return response;
  }

  // Halaman login admin lama dihapus: semua login lewat /login.
  if (matchesPath(pathname, "/admin/login")) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "";
    return NextResponse.redirect(loginUrl);
  }

  // Redirect /admin langsung ke /dashboard jika sudah atau belum login
  if (pathname === "/admin" || pathname === "/admin/") {
    const dashboardUrl = request.nextUrl.clone();
    dashboardUrl.pathname = "/dashboard";
    return NextResponse.redirect(dashboardUrl);
  }

  // Proteksi rute admin (fail-closed): tanpa sesi -> /login; bukan admin -> /profile.
  if (isProtectedPath) {
    if (!user) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.search = `?next=${encodeURIComponent(pathname)}`;
      return NextResponse.redirect(loginUrl);
    }
    if (!isAdmin) {
      const profileUrl = request.nextUrl.clone();
      profileUrl.pathname = "/profile";
      profileUrl.search = "";
      return NextResponse.redirect(profileUrl);
    }
    // Rute Super Admin Pusat; Admin Daerah dikembalikan ke /dashboard.
    if (SUPER_ADMIN_PATHS.some((p) => matchesPath(pathname, p)) && !isSuperAdmin) {
      const dashboardUrl = request.nextUrl.clone();
      dashboardUrl.pathname = "/dashboard";
      dashboardUrl.search = "";
      return NextResponse.redirect(dashboardUrl);
    }
  }

  const tenantRedirect = resolveTenantPublicRedirect(pathname, request.nextUrl.searchParams, {
    user,
    isSuperAdmin,
    tenantSlug,
    allowedTenantSlugs,
  });
  if (tenantRedirect) {
    const targetUrl = new URL(tenantRedirect, request.url);
    const redirectRes = NextResponse.redirect(targetUrl);
    for (const cookie of response.cookies.getAll()) {
      redirectRes.cookies.set(cookie);
    }
    return redirectRes;
  }

  // Sinkronkan cookie wilayah aktif saat pengguna login mengunjungi beranda tenant yang diizinkan (/ atau /[daerah]).
  if (user) {
    const route = extractPublicRouteTenant(pathname, request.nextUrl.searchParams);
    if (
      route?.kind === "home" &&
      (isSuperAdmin || allowedTenantSlugs.includes(route.targetSlug)) &&
      request.cookies.get(MEMBER_TENANT_COOKIE)?.value !== route.targetSlug
    ) {
      const existingCookies = response.cookies.getAll();
      request.cookies.set(MEMBER_TENANT_COOKIE, route.targetSlug);
      response = NextResponse.next({ request });
      for (const cookie of existingCookies) {
        response.cookies.set(cookie);
      }
      response.cookies.set(MEMBER_TENANT_COOKIE, route.targetSlug, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
    }
  }

  return response;
}
