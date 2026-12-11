-- Multi-tenant schema for BMH Pusat (Nasional) + 37 BMH Daerah.
-- Non-destructive & additive: all existing data is backfilled to the default 'pusat' tenant.
begin;

-- 1. Tenants table ------------------------------------------------------------
create table if not exists public.tenants (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (
    slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'
    and length(slug) between 2 and 64
  ),
  nama text not null check (length(btrim(nama)) between 2 and 120),
  kota text check (kota is null or length(btrim(kota)) <= 100),
  is_pusat boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists tenants_single_pusat
  on public.tenants (is_pusat)
  where is_pusat = true;

drop trigger if exists tenants_updated_at on public.tenants;
create trigger tenants_updated_at
  before update on public.tenants
  for each row execute function public.set_content_updated_at();

insert into public.tenants (slug, nama, kota, is_pusat, is_active)
values ('pusat', 'BMH Pusat (Nasional)', 'Jakarta', true, true)
on conflict (slug) do nothing;

create or replace function public.pusat_tenant_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.tenants where is_pusat = true limit 1;
$$;

revoke execute on function public.pusat_tenant_id() from public;
grant execute on function public.pusat_tenant_id() to anon, authenticated;

-- 2. Add tenant_id to all domain tables and backfill to 'pusat' ---------------
do $$
declare
  v_pusat uuid := public.pusat_tenant_id();
  t text;
begin
  if v_pusat is null then
    raise exception 'Pusat tenant not found';
  end if;

  foreach t in array array[
    'profiles',
    'sessions',
    'attendances',
    'event_settings',
    'hotel_rooms',
    'hotel_info_items',
    'hotel_contact',
    'gallery_albums',
    'gallery_contributions',
    'presentation_materials',
    'meeting_minutes',
    'meeting_highlights'
  ] loop
    execute format('alter table public.%I add column if not exists tenant_id uuid', t);
    execute format('update public.%I set tenant_id = $1 where tenant_id is null', t) using v_pusat;
    execute format('alter table public.%I alter column tenant_id set not null', t);
    execute format('alter table public.%I alter column tenant_id set default public.pusat_tenant_id()', t);
    if not exists (
      select 1 from pg_constraint
      where conrelid = format('public.%I', t)::regclass
        and conname = format('%s_tenant_id_fkey', t)
    ) then
      execute format(
        'alter table public.%I add constraint %I foreign key (tenant_id) references public.tenants(id) on delete restrict',
        t, format('%s_tenant_id_fkey', t)
      );
    end if;
  end loop;
end $$;

-- Grant select on profiles.tenant_id so public/anon queries can filter by tenant.
grant select (tenant_id) on public.profiles to anon, authenticated;

-- 3. Update sequences & unique constraints for multi-tenant isolation ---------
-- sessions: integer id + sequence + unique (tenant_id, slug)
alter table public.attendances alter column session_id type integer;
alter table public.sessions alter column id type integer;

create sequence if not exists public.sessions_id_seq;
select setval('public.sessions_id_seq', coalesce((select max(id) from public.sessions), 0) + 1, false);
alter table public.sessions alter column id set default nextval('public.sessions_id_seq');
alter sequence public.sessions_id_seq owned by public.sessions.id;

alter table public.sessions drop constraint if exists sessions_slug_key;
drop index if exists public.sessions_slug_key;
alter table public.sessions add constraint sessions_tenant_slug_key unique (tenant_id, slug);
create index if not exists sessions_tenant_hari_idx on public.sessions (tenant_id, hari, id);

-- profiles: unique participant per tenant + index
drop index if exists public.profiles_unique_participant;
create unique index profiles_unique_participant
  on public.profiles (tenant_id, lower(btrim(nama)), lower(btrim(perwakilan_daerah)))
  where nama is not null;
create index if not exists profiles_tenant_role_idx on public.profiles (tenant_id, role);

-- attendances: tenant indexes
create index if not exists attendances_tenant_time_idx on public.attendances (tenant_id, checked_in_at desc);
create index if not exists attendances_tenant_session_idx on public.attendances (tenant_id, session_id);

-- hotel_rooms: unique room number per tenant
alter table public.hotel_rooms drop constraint if exists hotel_rooms_nomor_key;
drop index if exists public.hotel_rooms_nomor_key;
alter table public.hotel_rooms add constraint hotel_rooms_tenant_nomor_key unique (tenant_id, nomor);

-- hotel_contact: remove id=1 singleton check, add sequence + unique(tenant_id)
alter table public.hotel_contact drop constraint if exists hotel_contact_id_check;
create sequence if not exists public.hotel_contact_id_seq;
select setval('public.hotel_contact_id_seq', coalesce((select max(id) from public.hotel_contact), 0) + 1, false);
alter table public.hotel_contact alter column id set default nextval('public.hotel_contact_id_seq');
alter sequence public.hotel_contact_id_seq owned by public.hotel_contact.id;
alter table public.hotel_contact add constraint hotel_contact_tenant_key unique (tenant_id);

-- event_settings: remove id=1 singleton check, add sequence + unique(tenant_id) + event_name
alter table public.event_settings drop constraint if exists event_settings_id_check;
create sequence if not exists public.event_settings_id_seq;
select setval('public.event_settings_id_seq', coalesce((select max(id) from public.event_settings), 0) + 1, false);
alter table public.event_settings alter column id set default nextval('public.event_settings_id_seq');
alter sequence public.event_settings_id_seq owned by public.event_settings.id;
alter table public.event_settings add constraint event_settings_tenant_key unique (tenant_id);

alter table public.event_settings
  add column if not exists event_name text not null default 'Rapat Kerja BMH'
  check (length(btrim(event_name)) between 2 and 200);

update public.event_settings
set event_name = 'Silaturahim & Rapat Kerja Nasional BMH 2027'
where tenant_id = public.pusat_tenant_id();

-- Content tenant ordering indexes
create index if not exists hotel_rooms_tenant_order_idx on public.hotel_rooms (tenant_id, urutan, id);
create index if not exists hotel_info_items_tenant_order_idx on public.hotel_info_items (tenant_id, urutan, id);
create index if not exists gallery_albums_tenant_order_idx on public.gallery_albums (tenant_id, urutan, id);
create index if not exists presentation_materials_tenant_order_idx on public.presentation_materials (tenant_id, urutan, id);
create index if not exists meeting_minutes_tenant_order_idx on public.meeting_minutes (tenant_id, urutan, id);
create index if not exists meeting_highlights_tenant_order_idx on public.meeting_highlights (tenant_id, urutan, id);
create index if not exists gallery_contributions_tenant_created_idx on public.gallery_contributions (tenant_id, created_at desc);

-- 4. Cross-tenant integrity triggers ------------------------------------------
-- Daerah tenants only allow 'admin' and 'peserta' roles.
create or replace function public.enforce_profile_tenant_role()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_pusat uuid := public.pusat_tenant_id();
begin
  if new.tenant_id is distinct from v_pusat
     and new.role not in ('admin'::public.app_role, 'peserta'::public.app_role) then
    raise exception 'Tenant daerah hanya mendukung role admin dan peserta' using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke execute on function public.enforce_profile_tenant_role() from public, anon, authenticated;

drop trigger if exists profiles_enforce_tenant_role on public.profiles;
create trigger profiles_enforce_tenant_role
  before insert or update of tenant_id, role on public.profiles
  for each row execute function public.enforce_profile_tenant_role();

-- Attendances inherit tenant_id from session and reject mismatched guest_id tenant.
create or replace function public.sync_attendance_tenant()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_session_tenant uuid;
  v_guest_tenant uuid;
begin
  select tenant_id into v_session_tenant from public.sessions where id = new.session_id;
  if v_session_tenant is null then
    raise exception 'Sesi absensi tidak ditemukan' using errcode = '23503';
  end if;
  new.tenant_id := v_session_tenant;

  if new.guest_id is not null then
    select tenant_id into v_guest_tenant from public.profiles where id = new.guest_id;
    if v_guest_tenant is distinct from v_session_tenant then
      raise exception 'Peserta tidak berasal dari daerah yang sama dengan sesi' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

revoke execute on function public.sync_attendance_tenant() from public, anon, authenticated;

drop trigger if exists attendances_sync_tenant on public.attendances;
create trigger attendances_sync_tenant
  before insert or update of session_id, guest_id, tenant_id on public.attendances
  for each row execute function public.sync_attendance_tenant();

-- Hotel room occupants must match room tenant_id.
create or replace function public.check_hotel_room_occupant()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_role public.app_role;
  v_profile_tenant uuid;
  v_room_tenant uuid;
  v_kapasitas smallint;
  v_jumlah int;
begin
  select role, tenant_id into v_role, v_profile_tenant
  from public.profiles where id = new.profile_id;
  if v_role is null or v_role = 'user' then
    raise exception 'Penghuni kamar tidak boleh ber-role user' using errcode = '23514';
  end if;

  select kapasitas, tenant_id into v_kapasitas, v_room_tenant
  from public.hotel_rooms where id = new.room_id for update;
  if v_room_tenant is null or v_profile_tenant is distinct from v_room_tenant then
    raise exception 'Penghuni kamar harus berasal dari daerah yang sama' using errcode = '23514';
  end if;

  select count(*) into v_jumlah from public.hotel_room_occupants
    where room_id = new.room_id and id is distinct from new.id;
  if v_jumlah >= v_kapasitas then
    raise exception 'Kamar sudah penuh (kapasitas %)', v_kapasitas using errcode = '23514';
  end if;
  return new;
end;
$$;

-- handle_new_user respects raw_app_meta_data->>'tenant_id' when valid, else pusat.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_meta_tenant text := nullif(btrim(new.raw_app_meta_data ->> 'tenant_id'), '');
  v_tenant_id uuid := public.pusat_tenant_id();
begin
  if v_meta_tenant is not null
     and v_meta_tenant ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    select id into v_tenant_id from public.tenants where id = v_meta_tenant::uuid;
    if v_tenant_id is null then
      v_tenant_id := public.pusat_tenant_id();
    end if;
  end if;

  if new.raw_app_meta_data ->> 'provider' = 'google' then
    insert into public.profiles (id, email, role, nama_google, tenant_id)
    values (
      new.id,
      new.email,
      'user',
      nullif(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name')), ''),
      public.pusat_tenant_id()
    )
    on conflict (id) do nothing;
  else
    insert into public.profiles (id, email, tenant_id)
    values (new.id, new.email, v_tenant_id)
    on conflict (id) do nothing;
  end if;
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- Include tenant_id in avatar broadcast payload.
create or replace function public.broadcast_profile_avatar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  begin
    perform realtime.send(
      jsonb_build_object('id', new.id, 'avatar_url', new.avatar_url, 'tenant_id', new.tenant_id),
      'avatar',
      'display-avatars',
      false
    );
  exception when others then
    null;
  end;
  return null;
end;
$$;

-- 5. Update public views with tenant_id --------------------------------------
create or replace view public.display_peserta as
  select id, nama, perwakilan_daerah, jabatan, kategori, tenant_id
  from public.profiles
  where role = 'peserta' and nama is not null;

grant select on public.display_peserta to anon, authenticated;

create or replace view public.display_avatars as
  select id, avatar_url, tenant_id
  from public.profiles
  where avatar_url is not null;

grant select on public.display_avatars to anon, authenticated;

commit;
