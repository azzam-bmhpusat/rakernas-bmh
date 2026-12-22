import { z } from "zod";
import { EVENT_INFO, FOOTER_DATA } from "@/content/rakernas";
import { addCalendarDays, fromWibDateTime, toWibDateTime, type EventSettings } from "@/lib/event-settings";

const httpsUrl = z.string().trim().max(2048, "URL maksimal 2048 karakter.").refine((value) => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && Boolean(url.hostname) && !url.username && !url.password;
  } catch { return false; }
}, "Gunakan URL HTTPS yang valid.");

const WHATSAPP_HOSTS = new Set(["wa.me", "api.whatsapp.com", "wa.link", "chat.whatsapp.com"]);
const whatsappUrl = httpsUrl.refine((value) => {
  try { return WHATSAPP_HOSTS.has(new URL(value).hostname.toLowerCase()); } catch { return false; }
}, "Gunakan tautan WhatsApp (mis. https://wa.me/6281234567890).");

const coordinate = (min: number, max: number, label: string) => z.string().trim()
  .min(1, `${label} wajib diisi.`)
  .transform(Number)
  .pipe(z.number().finite().min(min, `${label} minimal ${min}.`).max(max, `${label} maksimal ${max}.`));

export const eventScheduleSchema = z.object({
  startsAtLocal: z.string().refine((value) => fromWibDateTime(value) !== null, "Tanggal dan jam mulai tidak valid."),
  endDate: z.string().refine((value) => fromWibDateTime(`${value}T00:00`) !== null, "Pilih tanggal selesai yang valid."),
  endTime: z.string().refine((value) => value === "" || /^([01]\d|2[0-3]):[0-5]\d$/.test(value), "Jam selesai tidak valid."),
}).superRefine(({ startsAtLocal, endDate, endTime }, ctx) => {
  const startDate = startsAtLocal.slice(0, 10);
  if (endDate < startDate) {
    ctx.addIssue({ code: "custom", path: ["endDate"], message: "Tanggal selesai tidak boleh sebelum tanggal mulai." });
  } else if (endDate === startDate && endTime && endTime <= startsAtLocal.slice(11)) {
    ctx.addIssue({ code: "custom", path: ["endTime"], message: "Untuk acara sehari, jam selesai harus setelah jam mulai." });
  }
});

export const eventSettingsFormSchema = eventScheduleSchema.safeExtend({
  eventName: z.string().trim().min(2, "Nama acara minimal 2 karakter.").max(200, "Maksimal 200 karakter.").optional().default(EVENT_INFO.title),
  venueName: z.string().trim().min(1, "Nama tempat wajib diisi.").max(200, "Maksimal 200 karakter."),
  venueAddress: z.string().trim().min(1, "Alamat wajib diisi.").max(1000, "Maksimal 1000 karakter."),
  mapsUrl: httpsUrl,
  latitude: coordinate(-90, 90, "Lintang"),
  longitude: coordinate(-180, 180, "Bujur"),
  footerUrl: whatsappUrl,
}).transform(({ startsAtLocal, endTime, ...fields }): EventSettings => ({
  ...fields,
  startsAt: fromWibDateTime(startsAtLocal)!,
  endsAt: endTime ? fromWibDateTime(`${fields.endDate}T${endTime}`) : null,
}));

export type EventSettingsFormValues = z.input<typeof eventSettingsFormSchema>;
export type EventSettingsFieldErrors = Partial<Record<keyof EventSettingsFormValues, string>>;

export function toEventSettingsForm(settings: EventSettings): EventSettingsFormValues {
  return {
    eventName: settings.eventName ?? EVENT_INFO.title,
    venueName: settings.venueName, venueAddress: settings.venueAddress,
    mapsUrl: settings.mapsUrl, latitude: String(settings.latitude), longitude: String(settings.longitude),
    startsAtLocal: toWibDateTime(settings.startsAt),
    endDate: settings.endDate,
    endTime: settings.endsAt ? toWibDateTime(settings.endsAt).slice(11) : "",
    footerUrl: settings.footerUrl,
  };
}

export function eventSettingsToRow(settings: EventSettings) {
  return {
    event_name: settings.eventName ?? EVENT_INFO.title,
    venue_name: settings.venueName, venue_address: settings.venueAddress,
    maps_url: settings.mapsUrl, latitude: settings.latitude, longitude: settings.longitude,
    starts_at: settings.startsAt, end_date: settings.endDate, ends_at: settings.endsAt, footer_url: settings.footerUrl,
  };
}

/** Validate database reads too: corrupt or incomplete rows must not reach the public page. */
export function eventSettingsFromRow(row: Record<string, unknown>): EventSettings | null {
  if (typeof row.starts_at !== "string" || !Number.isFinite(Date.parse(row.starts_at))) return null;
  if (row.ends_at !== null && (typeof row.ends_at !== "string" || !Number.isFinite(Date.parse(row.ends_at)))) return null;
  const start = toWibDateTime(row.starts_at);
  const finish = typeof row.ends_at === "string" ? toWibDateTime(row.ends_at) : "";
  // Only untouched legacy rows lack an explicit date. Preserve their previously displayed range.
  const endDate = row.end_date === null
    ? finish.slice(0, 10) || addCalendarDays(start.slice(0, 10), 2)
    : row.end_date;
  if (finish && finish.slice(0, 10) !== endDate) return null;
  const parsed = eventSettingsFormSchema.safeParse({
    eventName: typeof row.event_name === "string" && row.event_name.trim() ? row.event_name : EVENT_INFO.title,
    venueName: row.venue_name, venueAddress: row.venue_address, mapsUrl: row.maps_url,
    latitude: row.latitude == null ? "" : String(row.latitude),
    longitude: row.longitude == null ? "" : String(row.longitude),
    startsAtLocal: start, endDate, endTime: finish.slice(11),
    // Tautan non-WhatsApp (data lama) tidak boleh menggugurkan seluruh pengaturan; admin diminta menggantinya saat menyimpan.
    footerUrl: whatsappUrl.safeParse(row.footer_url).success ? row.footer_url : FOOTER_DATA.committee.url,
  });
  return parsed.success ? parsed.data : null;
}
