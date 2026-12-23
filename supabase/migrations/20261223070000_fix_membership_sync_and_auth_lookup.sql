-- Fix membership sync trigger when profiles.tenant_id changes on create/update,
-- add service-role-only lookup RPC for auth.users by email (handles orphan auth users),
-- and clean up accidental 'pusat' memberships added to regional accounts created on 2026-12-23.
begin;

-- 1. Service-role-only helper to look up an auth user by normalized email -----
create or replace function public.find_auth_user_by_email(target_email text)
returns table (
  id uuid,
  email text,
  last_sign_in_at timestamptz,
  raw_app_meta_data jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    u.id,
    u.email::text,
    u.last_sign_in_at,
    u.raw_app_meta_data
  from auth.users u
  where lower(u.email) = lower(btrim(target_email))
    and u.deleted_at is null
  limit 1;
$$;

revoke all on function public.find_auth_user_by_email(text) from public, anon, authenticated;
grant execute on function public.find_auth_user_by_email(text) to service_role;

-- 2. Fix sync_profile_primary_membership to remove stale old primary tenant ---
create or replace function public.sync_profile_primary_membership()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and old.tenant_id is distinct from new.tenant_id then
    delete from public.user_tenant_memberships
    where user_id = new.id
      and tenant_id = old.tenant_id;
  end if;

  insert into public.user_tenant_memberships (user_id, tenant_id, role)
  values (new.id, new.tenant_id, new.role)
  on conflict (user_id, tenant_id) do update
    set role = excluded.role;
  return new;
end;
$$;

revoke execute on function public.sync_profile_primary_membership() from public, anon, authenticated;

-- 3. Remove accidental 'pusat' memberships created today for regional accounts
delete from public.user_tenant_memberships m
using public.profiles p
where m.user_id = p.id
  and p.tenant_id <> public.pusat_tenant_id()
  and m.tenant_id = public.pusat_tenant_id()
  and p.created_at >= '2026-12-23 00:00:00+00';

commit;
