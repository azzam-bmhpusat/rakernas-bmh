-- Multi-tenant user memberships: allows one auth.users account to belong to multiple tenants
-- with independent roles per tenant and one hotel room per tenant.
-- Non-destructive & idempotent: profiles.tenant_id/role remain the user's primary (origin) tenant.
begin;

-- 1. user_tenant_memberships table -------------------------------------------
create table if not exists public.user_tenant_memberships (
  user_id uuid not null references public.profiles(id) on delete cascade,
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  role public.app_role not null default 'peserta',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, tenant_id)
);

create index if not exists utm_tenant_role_idx
  on public.user_tenant_memberships (tenant_id, role);

create index if not exists utm_user_idx
  on public.user_tenant_memberships (user_id);

drop trigger if exists utm_updated_at on public.user_tenant_memberships;
create trigger utm_updated_at
  before update on public.user_tenant_memberships
  for each row execute function public.set_content_updated_at();

-- Backfill existing primary memberships from profiles
insert into public.user_tenant_memberships (user_id, tenant_id, role)
select id, tenant_id, role
from public.profiles
on conflict (user_id, tenant_id) do nothing;

-- 2. Role constraint & primary membership sync triggers ----------------------
create or replace function public.enforce_membership_tenant_role()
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

revoke execute on function public.enforce_membership_tenant_role() from public, anon, authenticated;

drop trigger if exists utm_enforce_tenant_role on public.user_tenant_memberships;
create trigger utm_enforce_tenant_role
  before insert or update of tenant_id, role on public.user_tenant_memberships
  for each row execute function public.enforce_membership_tenant_role();

create or replace function public.sync_profile_primary_membership()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.user_tenant_memberships (user_id, tenant_id, role)
  values (new.id, new.tenant_id, new.role)
  on conflict (user_id, tenant_id) do update
    set role = excluded.role;
  return new;
end;
$$;

revoke execute on function public.sync_profile_primary_membership() from public, anon, authenticated;

drop trigger if exists profiles_sync_primary_membership on public.profiles;
create trigger profiles_sync_primary_membership
  after insert or update of tenant_id, role on public.profiles
  for each row execute function public.sync_profile_primary_membership();

-- 3. hotel_room_occupants: allow 1 room per tenant ---------------------------
alter table public.hotel_room_occupants
  add column if not exists tenant_id uuid;

update public.hotel_room_occupants o
set tenant_id = r.tenant_id
from public.hotel_rooms r
where r.id = o.room_id
  and o.tenant_id is null;

alter table public.hotel_room_occupants
  alter column tenant_id set not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.hotel_room_occupants'::regclass
      and conname = 'hotel_room_occupants_tenant_id_fkey'
  ) then
    alter table public.hotel_room_occupants
      add constraint hotel_room_occupants_tenant_id_fkey
      foreign key (tenant_id) references public.tenants(id) on delete restrict;
  end if;
end $$;

-- Drop single-column unique constraint on profile_id (explicit + dynamic safety)
alter table public.hotel_room_occupants
  drop constraint if exists hotel_room_occupants_profile_id_key;

do $$
declare
  c_name text;
begin
  for c_name in
    select con.conname
    from pg_constraint con
    join pg_attribute att
      on att.attrelid = con.conrelid
     and att.attnum = any(con.conkey)
    where con.conrelid = 'public.hotel_room_occupants'::regclass
      and con.contype = 'u'
      and array_length(con.conkey, 1) = 1
      and att.attname = 'profile_id'
  loop
    execute format('alter table public.hotel_room_occupants drop constraint if exists %I', c_name);
  end loop;
end $$;

drop index if exists public.hotel_room_occupants_profile_id_key;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.hotel_room_occupants'::regclass
      and conname = 'hotel_room_occupants_tenant_profile_key'
  ) then
    alter table public.hotel_room_occupants
      add constraint hotel_room_occupants_tenant_profile_key unique (tenant_id, profile_id);
  end if;
end $$;

create index if not exists hotel_room_occupants_tenant_idx
  on public.hotel_room_occupants (tenant_id, room_id);

create or replace function public.check_hotel_room_occupant()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_role public.app_role;
  v_room_tenant uuid;
  v_kapasitas smallint;
  v_jumlah int;
begin
  select kapasitas, tenant_id into v_kapasitas, v_room_tenant
  from public.hotel_rooms where id = new.room_id for update;

  if v_room_tenant is null then
    raise exception 'Kamar hotel tidak ditemukan' using errcode = '23503';
  end if;

  new.tenant_id := v_room_tenant;

  select role into v_role
  from public.user_tenant_memberships
  where user_id = new.profile_id
    and tenant_id = v_room_tenant;

  if v_role is null then
    raise exception 'Penghuni kamar harus terdaftar di daerah yang sama' using errcode = '23514';
  end if;

  if v_role = 'user' then
    raise exception 'Penghuni kamar tidak boleh ber-role user' using errcode = '23514';
  end if;

  select count(*) into v_jumlah from public.hotel_room_occupants
    where room_id = new.room_id and id is distinct from new.id;
  if v_jumlah >= v_kapasitas then
    raise exception 'Kamar sudah penuh (kapasitas %)', v_kapasitas using errcode = '23514';
  end if;
  return new;
end;
$$;

-- 4. Attendance tenant check via memberships ---------------------------------
create or replace function public.sync_attendance_tenant()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_session_tenant uuid;
begin
  select tenant_id into v_session_tenant from public.sessions where id = new.session_id;
  if v_session_tenant is null then
    raise exception 'Sesi absensi tidak ditemukan' using errcode = '23503';
  end if;
  new.tenant_id := v_session_tenant;

  if new.guest_id is not null then
    if not exists (
      select 1
      from public.user_tenant_memberships
      where user_id = new.guest_id
        and tenant_id = v_session_tenant
    ) then
      raise exception 'Peserta tidak terdaftar di daerah yang sama dengan sesi' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

revoke execute on function public.sync_attendance_tenant() from public, anon, authenticated;

-- 5. Avatar broadcast to all member tenants ----------------------------------
create or replace function public.broadcast_profile_avatar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tid uuid;
  v_sent boolean := false;
begin
  begin
    for v_tid in
      select distinct m.tenant_id
      from public.user_tenant_memberships m
      where m.user_id = new.id
    loop
      v_sent := true;
      perform realtime.send(
        jsonb_build_object('id', new.id, 'avatar_url', new.avatar_url, 'tenant_id', v_tid),
        'avatar',
        'display-avatars',
        false
      );
    end loop;

    if not v_sent and new.tenant_id is not null then
      perform realtime.send(
        jsonb_build_object('id', new.id, 'avatar_url', new.avatar_url, 'tenant_id', new.tenant_id),
        'avatar',
        'display-avatars',
        false
      );
    end if;
  exception when others then
    null;
  end;
  return null;
end;
$$;

-- 6. Auth & RLS helper functions via memberships -----------------------------
create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_tenant_memberships m
    join public.tenants t on t.id = m.tenant_id
    where m.user_id = (select auth.uid())
      and m.role = 'admin'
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
    from public.user_tenant_memberships m
    join public.tenants t on t.id = m.tenant_id
    where m.user_id = (select auth.uid())
      and m.role = 'admin'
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
    or exists (
      select 1
      from public.user_tenant_memberships m
      join public.tenants t on t.id = m.tenant_id
      where m.user_id = (select auth.uid())
        and m.tenant_id = target_tenant_id
        and m.role = 'admin'
        and (t.is_pusat = true or t.is_active = true)
    );
$$;

create or replace function public.can_read_tenant(target_tenant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_super_admin()
    or exists (
      select 1
      from public.user_tenant_memberships m
      join public.tenants t on t.id = m.tenant_id
      where m.user_id = (select auth.uid())
        and m.tenant_id = target_tenant_id
        and (t.is_pusat = true or t.is_active = true)
    );
$$;

drop function if exists public.get_my_admin_scope();
create function public.get_my_admin_scope()
returns table (
  is_admin boolean,
  is_super_admin boolean,
  tenant_id uuid,
  tenant_slug text,
  tenant_nama text,
  tenant_active boolean,
  allowed_tenant_slugs text[],
  admin_tenant_slugs text[]
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    exists (
      select 1
      from public.user_tenant_memberships m
      join public.tenants tm on tm.id = m.tenant_id
      where m.user_id = p.id
        and m.role = 'admin'
        and (tm.is_pusat or tm.is_active)
    ) as is_admin,
    exists (
      select 1
      from public.user_tenant_memberships m
      join public.tenants tm on tm.id = m.tenant_id
      where m.user_id = p.id
        and m.role = 'admin'
        and tm.is_pusat
        and tm.is_active
    ) as is_super_admin,
    t.id as tenant_id,
    t.slug as tenant_slug,
    t.nama as tenant_nama,
    t.is_active as tenant_active,
    coalesce(
      (
        select array_agg(distinct t2.slug order by t2.slug)
        from public.user_tenant_memberships m2
        join public.tenants t2 on t2.id = m2.tenant_id
        where m2.user_id = p.id
          and (t2.is_pusat or t2.is_active)
      ),
      array[t.slug]
    ) as allowed_tenant_slugs,
    coalesce(
      (
        select array_agg(distinct t2.slug order by t2.slug)
        from public.user_tenant_memberships m2
        join public.tenants t2 on t2.id = m2.tenant_id
        where m2.user_id = p.id
          and m2.role = 'admin'
          and (t2.is_pusat or t2.is_active)
      ),
      array[]::text[]
    ) as admin_tenant_slugs
  from public.profiles p
  join public.tenants t on t.id = p.tenant_id
  where p.id = (select auth.uid());
$$;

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

-- 7. RLS policies on user_tenant_memberships & profiles ----------------------
alter table public.user_tenant_memberships enable row level security;
revoke all on public.user_tenant_memberships from anon;
grant select, insert, update, delete on public.user_tenant_memberships to authenticated;

drop policy if exists "read own or managed memberships" on public.user_tenant_memberships;
create policy "read own or managed memberships" on public.user_tenant_memberships
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or (select public.is_super_admin())
    or (select public.is_tenant_admin(tenant_id))
  );

drop policy if exists "tenant admin write memberships" on public.user_tenant_memberships;
create policy "tenant admin write memberships" on public.user_tenant_memberships
  for all to authenticated
  using ((select public.is_tenant_admin(tenant_id)))
  with check ((select public.is_tenant_admin(tenant_id)));

drop policy if exists "Admins can read tenant profiles" on public.profiles;
create policy "Admins can read tenant profiles" on public.profiles
  for select to authenticated
  using (
    (select public.is_super_admin())
    or exists (
      select 1
      from public.user_tenant_memberships m
      where m.user_id = profiles.id
        and (select public.is_tenant_admin(m.tenant_id))
    )
  );

-- 8. Public views backed by user_tenant_memberships --------------------------
create or replace view public.display_peserta as
  select
    p.id,
    p.nama,
    p.perwakilan_daerah,
    p.jabatan,
    p.kategori,
    m.tenant_id
  from public.user_tenant_memberships m
  join public.profiles p on p.id = m.user_id
  where m.role = 'peserta'
    and p.nama is not null;

grant select on public.display_peserta to anon, authenticated;

create or replace view public.display_avatars as
  select
    p.id,
    p.avatar_url,
    m.tenant_id
  from public.user_tenant_memberships m
  join public.profiles p on p.id = m.user_id
  where p.avatar_url is not null;

grant select on public.display_avatars to anon, authenticated;

create or replace view public.tenant_public_profiles as
  select
    p.id,
    m.tenant_id,
    m.role,
    p.nama,
    p.perwakilan_daerah,
    p.jabatan,
    p.kategori,
    p.avatar_url
  from public.user_tenant_memberships m
  join public.profiles p on p.id = m.user_id
  where p.nama is not null;

grant select on public.tenant_public_profiles to anon, authenticated;

commit;
