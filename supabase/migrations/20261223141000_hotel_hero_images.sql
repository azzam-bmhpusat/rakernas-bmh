-- UUID file gambar hero halaman /informasi-kamar-hotel per tenant (berlaku untuk Pusat & semua Daerah).
-- Path storage dibentuk dari tenant_id dan slot ('primary' | 'secondary'); NULL memakai gambar bawaan.
alter table public.site_content_settings
  add column if not exists hotel_hero_primary_id uuid,
  add column if not exists hotel_hero_secondary_id uuid;
