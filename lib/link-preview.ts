/**
 * Bot pembuat pratinjau tautan (WhatsApp, Telegram, Facebook, X, dsb.) tidak punya sesi login.
 * Untuk halaman anggota, bot ini boleh membaca <head> (tag OG); isi halaman tetap dijaga ProfileGate.
 */
const LINK_PREVIEW_BOT =
  /WhatsApp|facebookexternalhit|Facebot|Twitterbot|TelegramBot|Slackbot|LinkedInBot|Discordbot|Pinterest|SkypeUriPreview|Applebot|Googlebot|bingbot|redditbot|Embedly|Iframely|vkShare|Viber|Line\//i;

export function isLinkPreviewBot(userAgent: string | null | undefined): boolean {
  return Boolean(userAgent && LINK_PREVIEW_BOT.test(userAgent));
}

/** Gambar OG/Twitter dari konvensi file Next (mis. /notula-rapat/opengraph-image-1a2b3c): hanya judul & tema acara. */
export function isOgImagePath(pathname: string): boolean {
  return /\/(opengraph|twitter)-image(-[\w-]+)?$/.test(pathname);
}
