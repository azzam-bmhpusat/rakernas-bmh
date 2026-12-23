import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

const nextConfig: NextConfig = {
  /* config options here */
  // Izinkan akses dev server dari HP di Wi-Fi lokal maupun Cloudflare Quick Tunnel
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.16.*.*", "*.trycloudflare.com"],
  cacheComponents: true,
  // ExcelJS memakai API Node; adapter S3 opsional unzipper tidak digunakan aplikasi.
  serverExternalPackages: ["exceljs"],
  // Gambar konten dari bucket Storage publik 'konten' dan 'konten-media' (lib/content/schema.ts).
  images: {
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 2678400,
    remotePatterns: [
      { protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/konten/**" },
      { protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/konten-media/**" },
    ],
  },
  // Service worker PWA: jangan di-cache agar versi baru langsung terpakai.
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
  partialPrefetching: true,
  // Upload sampul album (maks 2 MB) atau 2 gambar hero kamar hotel (maks 1 MB/file) lewat Server Action + overhead multipart.
  // Izinkan origin Cloudflare Quick Tunnel untuk Server Actions hanya saat development.
  experimental: {
    serverActions: {
      bodySizeLimit: "2600kb",
      ...(isDev ? { allowedOrigins: ["*.trycloudflare.com"] } : {}),
    },
  },
  turbopack: {
    rules: {
      "*.css": {
        // Preserve CSS Module exports instead of converting them to global CSS.
        condition: { not: { path: /\.module\.css$/ } },
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
