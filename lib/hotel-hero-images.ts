import { CONTENT_MEDIA_BUCKET, contentImageUrl } from "@/lib/content/schema";

export const DEFAULT_HOTEL_HERO_PRIMARY = "/galeri-fasilitas-hotel/kamar.jpg";
export const DEFAULT_HOTEL_HERO_SECONDARY = "/galeri-fasilitas-hotel/gedung.jpg";

export const hotelHeroColumns = {
  primary: "hotel_hero_primary_id",
  secondary: "hotel_hero_secondary_id",
} as const;

export type HotelHeroSlot = keyof typeof hotelHeroColumns;

export interface HotelHeroImages {
  primaryUrl?: string;
  secondaryUrl?: string;
}

export function hotelHeroImagePath(tenantId: string, slot: HotelHeroSlot, id: string): string {
  return `hotel-hero/${tenantId}/${slot}/${id}.webp`;
}

// Hanya UUID dari site_content_settings. Jangan menerima URL atau path bebas dari formulir admin.
export function hotelHeroImageUrls(
  row: {
    tenant_id: string;
    hotel_hero_primary_id: string | null;
    hotel_hero_secondary_id: string | null;
  } | null,
): HotelHeroImages {
  if (!row) return {};
  function url(slot: HotelHeroSlot, id: string) {
    return contentImageUrl(`${CONTENT_MEDIA_BUCKET}/${hotelHeroImagePath(row!.tenant_id, slot, id)}`);
  }
  return {
    ...(row.hotel_hero_primary_id && { primaryUrl: url("primary", row.hotel_hero_primary_id) }),
    ...(row.hotel_hero_secondary_id && { secondaryUrl: url("secondary", row.hotel_hero_secondary_id) }),
  };
}
