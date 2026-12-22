import { describe, expect, it } from "vitest";
import { addCalendarDays, DEFAULT_EVENT_SETTINGS, formatEventDateRange, formatEventOpening, fromWibDateTime, getEventStatus, toWibDateTime } from "@/lib/event-settings";
import { eventSettingsFormSchema, eventSettingsFromRow, eventSettingsToRow, toEventSettingsForm } from "@/lib/event-settings-validation";
import { getDefaultDay, getTimeLeft } from "@/lib/rakernas-helpers";

describe("Event settings validation and WIB calendar", () => {
  const values = toEventSettingsForm(DEFAULT_EVENT_SETTINGS);

  it("preserves current defaults and round-trips storage without inventing a finish time", () => {
    const result = eventSettingsFormSchema.parse(values);
    expect(result.startsAt).toBe("2026-12-01T03:00:00.000Z");
    expect(result.endsAt).toBeNull();
    expect(result.footerUrl).toBe("https://wa.me/6289517795206");
    expect(eventSettingsFromRow(eventSettingsToRow(result))).toEqual(result);
  });

  it.each([
    ["latitude", ""], ["latitude", "91"], ["latitude", "NaN"], ["latitude", "Infinity"],
    ["longitude", "-181"], ["longitude", "abc"], ["venueName", "   "], ["venueAddress", ""],
    ["mapsUrl", "http://maps.google.com"], ["mapsUrl", "javascript:alert(1)"],
    ["footerUrl", "https://user:password@example.com"], ["footerUrl", "//example.com"], ["footerUrl", "https://example.com/panitia"],
    ["startsAtLocal", "2027-02-29T10:00"], ["startsAtLocal", "2026-12-01T24:00"],
    ["startsAtLocal", "2026-12-01"], ["endTime", "24:00"], ["endTime", "12:60"],
    ["endDate", ""], ["endDate", "2026-11-30"], ["endDate", "2027-02-29"],
    ["startsAtLocal", "0000-01-01T10:00"], ["startsAtLocal", "9999-12-31T10:00"],
  ])("rejects invalid %s: %s", (field, value) => {
    expect(eventSettingsFormSchema.safeParse({ ...values, [field]: value }).success).toBe(false);
  });

  it("accepts coordinate boundaries and trims copy/HTTPS URLs", () => {
    const result = eventSettingsFormSchema.parse({ ...values, latitude: "-90", longitude: "180", venueName: "  Aula Baru  ", footerUrl: " https://wa.me/6281234567890 " });
    expect(result).toMatchObject({ latitude: -90, longitude: 180, venueName: "Aula Baru", footerUrl: "https://wa.me/6281234567890" });
  });

  it.each([
    ["2026-12-31", "", "2027-01-01T00:00:00+07:00"],
    ["2026-12-31", "16:30", "2026-12-31T16:30:00+07:00"],
    ["2027-01-01", "00:00", "2027-01-01T00:00:00+07:00"],
    ["2027-01-01", "", "2027-01-02T00:00:00+07:00"],
    ["2027-01-04", "", "2027-01-05T00:00:00+07:00"],
    ["2027-01-04", "00:15", "2027-01-04T00:15:00+07:00"],
  ])("round-trips a finish on %s at '%s' and switches status at %s", (endDate, endTime, boundary) => {
    const form = { ...values, startsAtLocal: "2026-12-31T08:00", endDate, endTime };
    const settings = eventSettingsFormSchema.parse(form);
    const row = eventSettingsToRow(settings);
    expect(row.end_date).toBe(endDate);
    expect(row.ends_at).toBe(endTime ? new Date(boundary).toISOString() : null);
    const saved = eventSettingsFromRow(row)!;
    expect(toEventSettingsForm(saved)).toEqual(form);
    expect(getEventStatus(saved, Date.parse(boundary) - 1000)).toBe("started");
    expect(getEventStatus(saved, Date.parse(boundary))).toBe("finished");
  });

  it.each(["00:00", "09:59", "10:00"])("rejects same-day finish at %s for a 10:00 start", (endTime) => {
    const result = eventSettingsFormSchema.safeParse({ ...values, endDate: "2026-12-01", endTime });
    expect(result.error?.issues[0].path).toEqual(["endTime"]);
  });

  it("keeps the old date range until an admin saves an explicit end date", () => {
    const row = { ...eventSettingsToRow(DEFAULT_EVENT_SETTINGS), end_date: null };
    const previous = eventSettingsFromRow(row)!;
    expect(previous.endDate).toBe("2026-12-03");
    expect(previous.endsAt).toBeNull();
    const timed = eventSettingsFromRow({ ...row, ends_at: "2026-12-02T18:00:00Z" })!;
    expect(toEventSettingsForm(timed)).toMatchObject({ endDate: "2026-12-03", endTime: "01:00" });
    const edited = eventSettingsFormSchema.parse({ ...toEventSettingsForm(previous), endDate: "2026-12-09" });
    expect(eventSettingsFromRow(eventSettingsToRow(edited))?.endDate).toBe("2026-12-09");
  });

  it("rejects corrupt database rows and mismatched finish dates", () => {
    const row = eventSettingsToRow(DEFAULT_EVENT_SETTINGS);
    expect(eventSettingsFromRow({ ...row, latitude: null })).toBeNull();
    expect(eventSettingsFromRow({ ...row, starts_at: "invalid" })).toBeNull();
    expect(eventSettingsFromRow({ ...row, end_date: "2026-11-30" })).toBeNull();
    expect(eventSettingsFromRow({ ...row, ends_at: "2026-12-02T10:00:00+07:00" })).toBeNull();
    expect(eventSettingsFromRow({ ...row, maps_url: "http://example.com" })).toBeNull();
  });

  it("footer_url lama non-WhatsApp tetap terbaca (default panitia), tetapi ditolak saat disimpan", () => {
    const row = eventSettingsToRow(eventSettingsFormSchema.parse(values));
    expect(eventSettingsFromRow({ ...row, footer_url: "https://bmh.or.id" })?.footerUrl).toBe(DEFAULT_EVENT_SETTINGS.footerUrl);
    expect(eventSettingsFormSchema.safeParse({ ...values, footerUrl: "https://bmh.or.id" }).success).toBe(false);
  });

  it.each([
    ["2026-11-30T17:00:00Z", "2026-12-01", "01 Desember 2026"],
    ["2026-12-01T10:00:00+07:00", "2026-12-05", "01–05 Desember 2026"],
    ["2026-11-30T10:00:00+07:00", "2026-12-02", "30 November–02 Desember 2026"],
    ["2026-12-31T10:00:00+07:00", "2027-01-01", "31 Desember 2026–01 Januari 2027"],
    ["2028-02-28T10:00:00+07:00", "2028-03-01", "28 Februari–01 Maret 2028"],
  ])("formats the selected range from %s to %s", (startsAt, endDate, expected) => {
    expect(formatEventDateRange({ startsAt, endDate })).toBe(expected);
  });

  it("uses WIB at midnight and supports leap days without host timezone assumptions", () => {
    expect(toWibDateTime("2026-12-31T17:05:00Z")).toBe("2027-01-01T00:05");
    expect(fromWibDateTime("2028-02-29T00:00")).toBe("2028-02-28T17:00:00.000Z");
    expect(addCalendarDays("2026-02-30", 2)).toBe("");
    expect(formatEventOpening("2027-01-01T17:05:00Z")).toBe("02 Januari 2027, 00.05 WIB");
    expect(getDefaultDay("2027-01-01T17:00:00Z", "2026-12-31T10:00:00+07:00", "2027-01-02")).toBe("hari3");
    expect(getDefaultDay("2027-01-01T17:00:00Z", "2026-12-31T10:00:00+07:00", "2027-01-01")).toBe("hari1");
  });

  it("keeps countdown at zero after start and marks finished at the configured time", () => {
    const settings = eventSettingsFormSchema.parse({ ...values, endTime: "17:00" });
    expect(getEventStatus(settings, Date.parse("2026-12-01T02:59:59Z"))).toBe("upcoming");
    expect(getEventStatus(settings, Date.parse(settings.startsAt))).toBe("started");
    expect(getTimeLeft(settings.startsAt, settings.endsAt!).formatted).toEqual({ days: "00", hours: "00", minutes: "00", seconds: "00" });
    expect(getEventStatus(settings, Date.parse(settings.endsAt!))).toBe("finished");
    expect(getEventStatus({ ...settings, endsAt: null }, Date.parse("2030-01-01"))).toBe("finished");
  });
});
