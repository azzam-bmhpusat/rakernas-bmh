-- Migrasi 0040: Seed Dress Code bawaan (3 hari + catatan) untuk seluruh tenant daerah
-- serta trigger otomatis untuk setiap tenant baru agar siap dipakai dan dapat diedit per wilayah.

-- 1. Pastikan seluruh tenant memiliki baris site_content_settings dengan catatan Dress Code bawaan.
insert into public.site_content_settings (
  tenant_id,
  dresscode_note,
  facility_title,
  explore_title,
  explore_subtitle,
  show_jam_ramai
)
select
  t.id,
  'Songkok Nasional di setiap sesi',
  'Fasilitas Hotel',
  case when t.is_pusat then 'Jelajah Sekitar Blok M' else 'Jelajah Sekitar' end,
  case when t.is_pusat then 'Blok M, Jakarta Selatan' else '' end,
  t.is_pusat
from public.tenants t
on conflict (tenant_id) do nothing;

-- 2. Isi 3 item Dress Code default untuk setiap tenant yang belum memiliki data dresscode_items.
insert into public.dresscode_items (tenant_id, day_label, description, image_path, urutan)
select t.id, v.day_label, v.description, v.image_path, v.urutan
from public.tenants t
cross join (
  values
    ('Hari Pertama', 'Kemeja lengan panjang + Jas + Songkok Nasional.', '/dresscode/1.png', 1),
    ('Hari Kedua', 'Baju koko + Songkok Nasional.', '/dresscode/2.png', 2),
    ('Hari Ketiga', 'Batik lengan panjang + Songkok Nasional.', '/dresscode/3.png', 3)
) as v(day_label, description, image_path, urutan)
where not exists (
  select 1 from public.dresscode_items d where d.tenant_id = t.id
);

-- 3. Trigger otomatis agar setiap daerah baru yang dibuat juga terisi Dress Code bawaan.
create or replace function public.seed_default_dresscode_for_tenant()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.site_content_settings (
    tenant_id,
    dresscode_note,
    facility_title,
    explore_title,
    explore_subtitle,
    show_jam_ramai
  )
  values (
    new.id,
    'Songkok Nasional di setiap sesi',
    'Fasilitas Hotel',
    case when new.is_pusat then 'Jelajah Sekitar Blok M' else 'Jelajah Sekitar' end,
    case when new.is_pusat then 'Blok M, Jakarta Selatan' else '' end,
    new.is_pusat
  )
  on conflict (tenant_id) do nothing;

  insert into public.dresscode_items (tenant_id, day_label, description, image_path, urutan)
  values
    (new.id, 'Hari Pertama', 'Kemeja lengan panjang + Jas + Songkok Nasional.', '/dresscode/1.png', 1),
    (new.id, 'Hari Kedua', 'Baju koko + Songkok Nasional.', '/dresscode/2.png', 2),
    (new.id, 'Hari Ketiga', 'Batik lengan panjang + Songkok Nasional.', '/dresscode/3.png', 3);

  return new;
end;
$$;

revoke execute on function public.seed_default_dresscode_for_tenant() from public;

drop trigger if exists seed_default_dresscode_after_tenant_insert on public.tenants;
create trigger seed_default_dresscode_after_tenant_insert
  after insert on public.tenants
  for each row execute function public.seed_default_dresscode_for_tenant();
