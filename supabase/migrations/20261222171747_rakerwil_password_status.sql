-- Perubahan sandi di luar Manajemen User juga harus membatalkan status bawaan.
-- Pemicu ini hanya memperbarui penanda di metadata, tanpa menyalin sandi.
create schema if not exists private;

create or replace function private.clear_rakerwil_password_status()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.raw_app_meta_data := pg_catalog.jsonb_set(
    new.raw_app_meta_data, '{rakerwil_password}', '"custom"'::jsonb
  );
  return new;
end;
$$;

revoke all on function private.clear_rakerwil_password_status() from public, anon, authenticated;

create or replace trigger clear_rakerwil_password_status
before update of encrypted_password on auth.users
for each row
when (
  old.raw_app_meta_data ->> 'rakerwil_password' = 'default-2027'
  and new.raw_app_meta_data ->> 'rakerwil_password' = 'default-2027'
  and new.encrypted_password is distinct from old.encrypted_password
)
execute function private.clear_rakerwil_password_status();
