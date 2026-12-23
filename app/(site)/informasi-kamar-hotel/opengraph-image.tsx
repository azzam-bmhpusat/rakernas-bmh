import { OG_SIZE, renderOgCard } from "@/lib/og-card";

export const alt = "Informasi Kamar Hotel · Rapat Kerja BMH 2027";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return renderOgCard({ badge: "Informasi Kamar Hotel" });
}
