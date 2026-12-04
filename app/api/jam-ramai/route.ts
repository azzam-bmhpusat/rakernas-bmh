import { NextRequest, NextResponse } from "next/server";
import { JAKARTA_EXPLORE_GALLERY } from "@/content/rakernas";
import { ambilForecast } from "@/lib/besttime";
import { createAdminClient } from "@/lib/supabase/admin";

const CACHE_HARI = 7; // pola jam ramai jarang berubah -> refresh seminggu sekali

// GET /api/jam-ramai?tempat=Stadion%20Utama%20Gelora%20Bung%20Karno
// Hanya tempat di galeri Jelajah Sekitar Blok M yang dilayani, supaya endpoint
// tidak bisa dipakai orang lain untuk menghabiskan kredit BestTime.
export async function GET(req: NextRequest) {
  const tempat = req.nextUrl.searchParams.get("tempat")?.trim();
  const lokasi = JAKARTA_EXPLORE_GALLERY.find((item) => item.caption === tempat && item.mapsQuery);

  if (!lokasi?.mapsQuery) {
    return NextResponse.json({ error: "Tempat tidak terdaftar" }, { status: 404 });
  }

  const nama = lokasi.caption;
  const alamat = lokasi.mapsQuery;
  const cacheKey = `${nama}|${alamat}`.toLowerCase();

  let supabase: ReturnType<typeof createAdminClient>;
  try {
    supabase = createAdminClient();
  } catch {
    return NextResponse.json({ error: "Layanan belum dikonfigurasi" }, { status: 503 });
  }

  // 1. Cek cache
  const { data: cached } = await supabase
    .from("jam_ramai_cache")
    .select("*")
    .eq("cache_key", cacheKey)
    .maybeSingle();

  const masihFresh =
    cached && Date.now() - new Date(cached.updated_at).getTime() < CACHE_HARI * 24 * 60 * 60 * 1000;

  if (masihFresh) {
    return NextResponse.json({ source: "cache", ...cached });
  }

  // 2. Ambil dari BestTime (2 kredit per forecast sukses)
  try {
    const { venue, week } = await ambilForecast(nama, alamat);

    const row = {
      cache_key: cacheKey,
      venue_id: venue.venue_id,
      venue_name: venue.venue_name,
      venue_address: venue.venue_address,
      week,
      updated_at: new Date().toISOString(),
    };

    const { error: upsertError } = await supabase.from("jam_ramai_cache").upsert(row, { onConflict: "cache_key" });
    if (upsertError) console.error("jam_ramai_cache upsert gagal:", upsertError.message);

    return NextResponse.json({ source: "besttime", ...row });
  } catch (err) {
    // Kalau API gagal tapi ada cache lama, tetap tampilkan yang lama
    if (cached) return NextResponse.json({ source: "cache-stale", ...cached });

    console.error("BestTime forecast gagal:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Data jam ramai tidak tersedia" }, { status: 502 });
  }
}
