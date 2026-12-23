-- Hardens SECURITY DEFINER RPC/helper execute grants, restricts existing
-- public.tenants SELECT policy to authenticated while adding a dedicated
-- anon SELECT policy without is_super_admin(), and adds covering indexes
-- for three unindexed foreign keys.

-- 1. Restrict "read active tenants" to authenticated and add anon-only SELECT policy.
alter policy "read active tenants" on public.tenants
  to authenticated
  using (is_active = true or (select public.is_super_admin()));

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'tenants'
      and policyname = 'read active tenants anon'
  ) then
    create policy "read active tenants anon" on public.tenants
      for select to anon
      using (is_active = true);
  end if;
end
$$;

-- 2. Revoke direct anon/public EXECUTE on SECURITY DEFINER helper functions.
revoke all on function public.can_read_tenant(uuid) from public, anon;
grant execute on function public.can_read_tenant(uuid) to authenticated;

revoke all on function public.current_tenant_id() from public, anon;
grant execute on function public.current_tenant_id() to authenticated;

revoke all on function public.get_my_admin_scope() from public, anon;
grant execute on function public.get_my_admin_scope() to authenticated;

revoke all on function public.is_super_admin() from public, anon;
grant execute on function public.is_super_admin() to authenticated;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

revoke all on function public.is_tenant_admin(uuid) from public, anon;
grant execute on function public.is_tenant_admin(uuid) to authenticated;

-- Trigger functions do not need EXECUTE granted to client roles.
revoke all on function public.seed_default_dresscode_for_tenant() from public, anon, authenticated;
revoke all on function public.sync_rundown_item_tenant() from public, anon, authenticated;

-- 3. Add covering indexes for unindexed foreign keys.
create index if not exists attendances_guest_id_idx on public.attendances (guest_id);
create index if not exists hotel_room_occupants_profile_id_idx on public.hotel_room_occupants (profile_id);
create index if not exists gallery_contributions_uploader_id_idx on public.gallery_contributions (uploader_id);
