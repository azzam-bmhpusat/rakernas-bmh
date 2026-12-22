import { CONTENT_MEDIA_BUCKET, contentImageUrl } from "@/lib/content/schema";

export const imageColumns = { logo: "logo_id", whatsapp: "whatsapp_photo_id" } as const;
export type EventImage = keyof typeof imageColumns;

export function eventImagePath(tenantId: string, kind: EventImage, id: string) {
  return `tenant-images/${tenantId}/${kind}/${id}.webp`;
}

// Hanya UUID dari event_settings. Jangan menerima URL atau path dari formulir admin.
export function eventImageUrls(row: {
  tenant_id: string;
  logo_id: string | null;
  whatsapp_photo_id: string | null;
}) {
  function url(kind: EventImage, id: string) {
    return contentImageUrl(`${CONTENT_MEDIA_BUCKET}/${eventImagePath(row.tenant_id, kind, id)}`);
  }
  return {
    ...(row.logo_id && { logoUrl: url("logo", row.logo_id) }),
    ...(row.whatsapp_photo_id && { whatsappPhotoUrl: url("whatsapp", row.whatsapp_photo_id) }),
  };
}
