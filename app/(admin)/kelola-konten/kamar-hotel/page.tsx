import { createAdminClient } from "@/lib/supabase/admin";
import { ROOM_SELECT, readAdminHotelHeroImages, readAdminRows } from "@/lib/content/server";
import type { RoomRow } from "@/lib/content/schema";
import { ContentManager, type ContentRowData } from "@/components/admin/content-manager";
import { HotelHeroImagesForm } from "@/components/admin/hotel-hero-images-form";
import { HotelContactForm, RoomManager, type PesertaOption } from "@/components/admin/room-occupants";
import { requireAdminPage } from "../shared";

export const instant = false;

export default async function KelolaKamarHotelPage() {
  const ctx = await requireAdminPage();
  const activeTenant = ctx.activeTenant ?? ctx.ownTenant;
  const db = createAdminClient();
  const [rooms, info, kontak, memberRows, occRows, heroImages] = await Promise.all([
    readAdminRows<RoomRow>("hotel_rooms", activeTenant.id, ROOM_SELECT),
    readAdminRows<ContentRowData>("hotel_info_items", activeTenant.id),
    db.from("hotel_contact").select("nama, whatsapp").eq("tenant_id", activeTenant.id).maybeSingle(),
    db
      .from("user_tenant_memberships")
      .select("user_id, role, profiles!inner(id, nama, perwakilan_daerah)")
      .eq("tenant_id", activeTenant.id)
      .neq("role", "user")
      .not("profiles.nama", "is", null),
    db
      .from("hotel_room_occupants")
      .select("profile_id, room_id")
      .eq("tenant_id", activeTenant.id),
    readAdminHotelHeroImages(activeTenant.id),
  ]);

  const roomByProfile = new Map<string, number>();
  for (const o of (occRows.data ?? []) as { profile_id: string; room_id: number }[]) {
    roomByProfile.set(o.profile_id, o.room_id);
  }

  const pesertaOptions: PesertaOption[] = ((memberRows.data ?? []) as unknown as {
    user_id: string;
    profiles:
      | { id: string; nama: string | null; perwakilan_daerah: string | null }
      | { id: string; nama: string | null; perwakilan_daerah: string | null }[]
      | null;
  }[])
    .map((m) => {
      const p = Array.isArray(m.profiles) ? m.profiles[0] : m.profiles;
      if (!p) return null;
      return {
        id: p.id,
        nama: p.nama?.trim() || "(tanpa nama)",
        wilayah: p.perwakilan_daerah?.trim() || "-",
        roomId: roomByProfile.get(p.id) ?? null,
      };
    })
    .filter((x): x is PesertaOption => x !== null)
    .sort((a, b) => a.nama.localeCompare(b.nama, "id"));

  return (
    <div className="space-y-6">
      <RoomManager
        rooms={rooms.map(({ hotel_room_occupants, ...r }) => ({ ...r, penghuni: hotel_room_occupants.map((o) => o.profile_id) }))}
        peserta={pesertaOptions}
        tenantName={activeTenant.nama}
        publicHref="/informasi-kamar-hotel"
      />
      <HotelHeroImagesForm
        key={`${activeTenant.id}:${heroImages.primaryUrl ?? ""}:${heroImages.secondaryUrl ?? ""}`}
        tenantId={activeTenant.id}
        tenantName={activeTenant.nama}
        initial={heroImages}
      />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start">
        <ContentManager kind="info" rows={info} secondaryHeader />
        <HotelContactForm initial={kontak.data ?? null} />
      </div>
    </div>
  );
}
