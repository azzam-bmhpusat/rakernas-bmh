-- Multi-tenant RLS policies, admin scope RPC, and 37 BMH regions seed.
begin;

-- 1. Auth & tenant scope helper functions -------------------------------------
create or replace function public.current_tenant_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select tenant_id from public.profiles where id = (select auth.uid());
$$;

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    join public.tenants t on t.id = p.tenant_id
    where p.id = (select auth.uid())
      and p.role = 'admin'
      and t.is_pusat = true
      and t.is_active = true
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    join public.tenants t on t.id = p.tenant_id
    where p.id = (select auth.uid())
      and p.role = 'admin'
      and (t.is_pusat = true or t.is_active = true)
  );
$$;

create or replace function public.is_tenant_admin(target_tenant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_super_admin()
    or (public.is_admin() and public.current_tenant_id() = target_tenant_id);
$$;

create or replace function public.can_read_tenant(target_tenant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_super_admin()
    or public.current_tenant_id() = target_tenant_id;
$$;

create or replace function public.get_my_admin_scope()
returns table (
  is_admin boolean,
  is_super_admin boolean,
  tenant_id uuid,
  tenant_slug text,
  tenant_nama text,
  tenant_active boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    (p.role = 'admin' and (t.is_pusat or t.is_active)) as is_admin,
    (p.role = 'admin' and t.is_pusat and t.is_active) as is_super_admin,
    t.id as tenant_id,
    t.slug as tenant_slug,
    t.nama as tenant_nama,
    t.is_active as tenant_active
  from public.profiles p
  join public.tenants t on t.id = p.tenant_id
  where p.id = (select auth.uid());
$$;

revoke execute on function public.current_tenant_id() from public;
grant execute on function public.current_tenant_id() to authenticated;

revoke execute on function public.is_super_admin() from public;
grant execute on function public.is_super_admin() to authenticated;

revoke execute on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

revoke execute on function public.is_tenant_admin(uuid) from public;
grant execute on function public.is_tenant_admin(uuid) to authenticated;

revoke execute on function public.can_read_tenant(uuid) from public;
grant execute on function public.can_read_tenant(uuid) to authenticated;

revoke execute on function public.get_my_admin_scope() from public;
grant execute on function public.get_my_admin_scope() to authenticated;

-- 2. RLS policies -------------------------------------------------------------
-- tenants
alter table public.tenants enable row level security;
grant select on public.tenants to anon, authenticated;
grant insert, update, delete on public.tenants to authenticated;

drop policy if exists "read active tenants" on public.tenants;
create policy "read active tenants" on public.tenants
  for select to anon, authenticated
  using (is_active = true or (select public.is_super_admin()));

drop policy if exists "super admin write tenants" on public.tenants;
create policy "super admin write tenants" on public.tenants
  for all to authenticated
  using ((select public.is_super_admin()))
  with check ((select public.is_super_admin()));

-- profiles
drop policy if exists "Admins can read all profiles" on public.profiles;
drop policy if exists "Admins can read tenant profiles" on public.profiles;
create policy "Admins can read tenant profiles" on public.profiles
  for select to authenticated
  using (
    (select public.is_super_admin())
    or ((select public.is_admin()) and tenant_id = (select public.current_tenant_id()))
  );

-- sessions, attendances, event_settings (public read, tenant-admin write)
drop policy if exists "admin write sessions" on public.sessions;
create policy "admin write sessions" on public.sessions
  for all to authenticated
  using ((select public.is_tenant_admin(tenant_id)))
  with check ((select public.is_tenant_admin(tenant_id)));

drop policy if exists "admin write attendances" on public.attendances;
create policy "admin write attendances" on public.attendances
  for all to authenticated
  using ((select public.is_tenant_admin(tenant_id)))
  with check ((select public.is_tenant_admin(tenant_id)));

drop policy if exists "Admins can update event settings" on public.event_settings;
drop policy if exists "admin write event_settings" on public.event_settings;
create policy "admin write event_settings" on public.event_settings
  for update to authenticated
  using ((select public.is_tenant_admin(tenant_id)))
  with check ((select public.is_tenant_admin(tenant_id)));

-- hotel & publication tables (scoped read + tenant-admin write)
do $$
declare
  t text;
begin
  foreach t in array array[
    'hotel_rooms',
    'hotel_info_items',
    'hotel_contact',
    'gallery_albums',
    'presentation_materials',
    'meeting_minutes',
    'meeting_highlights'
  ] loop
    execute format('drop policy if exists "authenticated read %s" on public.%I', t, t);
    execute format('drop policy if exists "tenant read %s" on public.%I', t, t);
    execute format(
      'create policy "tenant read %s" on public.%I for select to authenticated using ((select public.can_read_tenant(tenant_id)))',
      t, t
    );

    execute format('drop policy if exists "admin write %s" on public.%I', t, t);
    execute format('drop policy if exists "tenant admin write %s" on public.%I', t, t);
    execute format(
      'create policy "tenant admin write %s" on public.%I for all to authenticated using ((select public.is_tenant_admin(tenant_id))) with check ((select public.is_tenant_admin(tenant_id)))',
      t, t
    );
  end loop;
end $$;

-- hotel_room_occupants (scoped via hotel_rooms.tenant_id)
drop policy if exists "authenticated read hotel_room_occupants" on public.hotel_room_occupants;
drop policy if exists "tenant read hotel_room_occupants" on public.hotel_room_occupants;
create policy "tenant read hotel_room_occupants" on public.hotel_room_occupants
  for select to authenticated
  using (
    exists (
      select 1 from public.hotel_rooms r
      where r.id = room_id and (select public.can_read_tenant(r.tenant_id))
    )
  );

drop policy if exists "admin write hotel_room_occupants" on public.hotel_room_occupants;
drop policy if exists "tenant admin write hotel_room_occupants" on public.hotel_room_occupants;
create policy "tenant admin write hotel_room_occupants" on public.hotel_room_occupants
  for all to authenticated
  using (
    exists (
      select 1 from public.hotel_rooms r
      where r.id = room_id and (select public.is_tenant_admin(r.tenant_id))
    )
  )
  with check (
    exists (
      select 1 from public.hotel_rooms r
      where r.id = room_id and (select public.is_tenant_admin(r.tenant_id))
    )
  );

-- gallery_contributions (scoped read + tenant-admin delete)
drop policy if exists "authenticated read gallery_contributions" on public.gallery_contributions;
drop policy if exists "tenant read gallery_contributions" on public.gallery_contributions;
create policy "tenant read gallery_contributions" on public.gallery_contributions
  for select to authenticated
  using ((select public.can_read_tenant(tenant_id)));

drop policy if exists "admin delete gallery_contributions" on public.gallery_contributions;
drop policy if exists "tenant admin delete gallery_contributions" on public.gallery_contributions;
create policy "tenant admin delete gallery_contributions" on public.gallery_contributions
  for delete to authenticated
  using ((select public.is_tenant_admin(tenant_id)));

-- 3. Pre-seed 37 BMH regions + default event_settings ----------------------
insert into public.tenants (slug, nama, kota, is_pusat, is_active)
values
  ('aceh', 'BMH Aceh', 'Banda Aceh', false, true),
  ('sumatera-utara', 'BMH Sumatera Utara', 'Medan', false, true),
  ('sumatera-barat', 'BMH Sumatera Barat', 'Padang', false, true),
  ('riau', 'BMH Riau', 'Pekanbaru', false, true),
  ('kepulauan-riau', 'BMH Kepulauan Riau', 'Batam', false, true),
  ('jambi', 'BMH Jambi', 'Jambi', false, true),
  ('sumatera-selatan', 'BMH Sumatera Selatan', 'Palembang', false, true),
  ('bangka-belitung', 'BMH Bangka Belitung', 'Pangkalpinang', false, true),
  ('bengkulu', 'BMH Bengkulu', 'Bengkulu', false, true),
  ('lampung', 'BMH Lampung', 'Bandar Lampung', false, true),
  ('banten', 'BMH Banten', 'Serang', false, true),
  ('jawa-barat', 'BMH Jawa Barat', 'Bandung', false, true),
  ('jawa-tengah', 'BMH Jawa Tengah', 'Semarang', false, true),
  ('di-yogyakarta', 'BMH D.I. Yogyakarta', 'Yogyakarta', false, true),
  ('jawa-timur', 'BMH Jawa Timur', 'Surabaya', false, true),
  ('bali', 'BMH Bali', 'Denpasar', false, true),
  ('nusa-tenggara-barat', 'BMH Nusa Tenggara Barat', 'Mataram', false, true),
  ('nusa-tenggara-timur', 'BMH Nusa Tenggara Timur', 'Kupang', false, true),
  ('kalimantan-barat', 'BMH Kalimantan Barat', 'Pontianak', false, true),
  ('kalimantan-tengah', 'BMH Kalimantan Tengah', 'Palangka Raya', false, true),
  ('kalimantan-selatan', 'BMH Kalimantan Selatan', 'Banjarmasin', false, true),
  ('kalimantan-timur', 'BMH Kalimantan Timur', 'Balikpapan', false, true),
  ('kalimantan-utara', 'BMH Kalimantan Utara', 'Tarakan', false, true),
  ('sulawesi-utara', 'BMH Sulawesi Utara', 'Manado', false, true),
  ('gorontalo', 'BMH Gorontalo', 'Gorontalo', false, true),
  ('sulawesi-tengah', 'BMH Sulawesi Tengah', 'Palu', false, true),
  ('sulawesi-barat', 'BMH Sulawesi Barat', 'Mamuju', false, true),
  ('sulawesi-selatan', 'BMH Sulawesi Selatan', 'Makassar', false, true),
  ('sulawesi-tenggara', 'BMH Sulawesi Tenggara', 'Kendari', false, true),
  ('maluku', 'BMH Maluku', 'Ambon', false, true),
  ('maluku-utara', 'BMH Maluku Utara', 'Ternate', false, true),
  ('papua', 'BMH Papua', 'Jayapura', false, true),
  ('papua-barat', 'BMH Papua Barat', 'Manokwari', false, true),
  ('papua-barat-daya', 'BMH Papua Barat Daya', 'Sorong', false, true),
  ('papua-selatan', 'BMH Papua Selatan', 'Merauke', false, true),
  ('papua-tengah', 'BMH Papua Tengah', 'Nabire', false, true),
  ('papua-pegunungan', 'BMH Papua Pegunungan', 'Wamena', false, true)
on conflict (slug) do nothing;

insert into public.event_settings (
  tenant_id,
  event_name,
  venue_name,
  venue_address,
  maps_url,
  latitude,
  longitude,
  starts_at,
  ends_at,
  footer_url
)
select
  t.id,
  'Rapat Kerja ' || t.nama,
  coalesce(nullif(btrim(t.kota), ''), 'Kantor ' || t.nama),
  'Kantor Perwakilan ' || t.nama || coalesce(', ' || nullif(btrim(t.kota), ''), ''),
  'https://maps.google.com',
  -6.2088,
  106.8456,
  '2027-02-01T08:00:00+07:00'::timestamptz,
  null,
  'https://bmh.or.id'
from public.tenants t
where not exists (
  select 1 from public.event_settings es where es.tenant_id = t.id
);

commit;
