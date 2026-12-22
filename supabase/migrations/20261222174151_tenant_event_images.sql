-- UUID file, bukan URL bebas. Path storage selalu dibentuk dari tenant_id dan jenis gambar.
-- NULL mempertahankan gambar bawaan di setiap posisi, termasuk untuk daerah baru.
alter table public.event_settings
  add column logo_id uuid,
  add column whatsapp_photo_id uuid,
  add constraint event_settings_pusat_logo_locked
    check (logo_id is null or tenant_id <> public.pusat_tenant_id());
