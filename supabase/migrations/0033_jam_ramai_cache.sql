-- Cache jam ramai per lokasi (biar tidak bayar kredit BestTime tiap request)
create table if not exists public.jam_ramai_cache (
  id            uuid primary key default gen_random_uuid(),
  cache_key     text unique not null,          -- lower(nama|alamat)
  venue_id      text,
  venue_name    text not null,
  venue_address text not null,
  -- [{ day_int:0..6 (0=Senin), day_text, hours:[24 angka 0-100, index = jam 0..23] }]
  week          jsonb not null,
  updated_at    timestamptz not null default now()
);

-- Hanya server (service role) yang boleh baca/tulis
alter table public.jam_ramai_cache enable row level security;
