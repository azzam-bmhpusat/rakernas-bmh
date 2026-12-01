import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { isLinkPreviewBot, isOgImagePath } from "@/lib/link-preview";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

const PAGES = [
  { dir: "app/(site)/informasi-kamar-hotel", path: "/informasi-kamar-hotel", hero: "components/rakernas/hotel-info.tsx" },
  { dir: "app/(site)/publikasi/foto-galeri-kegiatan", path: "/publikasi/foto-galeri-kegiatan", hero: "components/rakernas/galeri-kegiatan.tsx" },
  { dir: "app/(site)/publikasi/materi-presentasi-rakernas", path: "/publikasi/materi-presentasi-rakernas", hero: "components/rakernas/materi-presentasi.tsx" },
  { dir: "app/(site)/publikasi/notula-rapat", path: "/publikasi/notula-rapat", hero: "components/rakernas/notula-rapat.tsx" },
];

describe("isLinkPreviewBot", () => {
  it("mengenali bot pratinjau tautan", () => {
    for (const ua of [
      "WhatsApp/2.23.20.0 A",
      "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
      "TelegramBot (like TwitterBot)",
      "Twitterbot/1.0",
      "Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)",
      "Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)",
      "LinkedInBot/1.0",
    ]) expect(isLinkPreviewBot(ua), ua).toBe(true);
  });

  it("browser biasa tetap dianggap manusia", () => {
    for (const ua of [
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
      "",
      null,
    ]) expect(isLinkPreviewBot(ua)).toBe(false);
  });
});

describe("isOgImagePath", () => {
  it("gambar OG/Twitter dari konvensi file Next", () => {
    expect(isOgImagePath("/informasi-kamar-hotel/opengraph-image-1a2b3c")).toBe(true);
    expect(isOgImagePath("/publikasi/notula-rapat/opengraph-image")).toBe(true);
    expect(isOgImagePath("/publikasi/notula-rapat/twitter-image-9z")).toBe(true);
  });

  it("halaman biasa bukan gambar OG", () => {
    expect(isOgImagePath("/informasi-kamar-hotel")).toBe(false);
    expect(isOgImagePath("/publikasi/foto-galeri-kegiatan/kontributor")).toBe(false);
    expect(isOgImagePath("/opengraph-image/../informasi-kamar-hotel")).toBe(false);
  });
});

describe("middleware halaman anggota", () => {
  it("bot pratinjau & gambar OG lolos, manusia tanpa sesi tetap ke /login", () => {
    const mw = read("lib/supabase/middleware.ts");
    expect(mw).toContain('if (!user && (isOgImagePath(pathname) || isLinkPreviewBot(request.headers.get("user-agent")))) {');
    expect(mw).toContain('loginUrl.search = `?next=${encodeURIComponent(memberPath)}`;');
  });
});

describe("OG & tombol bagikan per halaman", () => {
  it.each(PAGES)("$path punya gambar OG, metadata sosial, dan tombol Bagikan", ({ dir, path, hero }) => {
    const og = read(`${dir}/opengraph-image.tsx`);
    expect(og).toContain("renderOgCard({ badge:");
    expect(read(`${dir}/page.tsx`)).toContain(`buildSocialMetadata({ title: TITLE, path: "${path}" })`);
    const heroSrc = read(hero);
    expect(heroSrc.includes(`path: "${path}"`) || heroSrc.includes(`path="${path}"`)).toBe(true);
  });
});
