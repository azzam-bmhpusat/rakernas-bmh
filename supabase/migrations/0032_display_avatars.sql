-- Videotron (/display): foto profil di kolom Sudah Hadir + ganti foto realtime.
-- 1) View display_avatars: hanya id + path foto (bucket 'avatars' memang publik, path = '{user_id}/avatar').
--    Kolom avatar_url tidak di-grant ke anon (lihat 0010), jadi diekspos lewat view seperti display_peserta (0029).
-- 2) Broadcast dari database: setiap avatar_url berubah, kirim {id, avatar_url} ke channel publik
--    'display-avatars' (event 'avatar'). Tabel profiles TIDAK ditambahkan ke publikasi realtime
--    agar kolom privat (email, role, dll.) tidak ikut tersiar.
begin;

create or replace view public.display_avatars as
  select id, avatar_url
  from public.profiles
  where avatar_url is not null;

grant select on public.display_avatars to anon, authenticated;

create or replace function public.broadcast_profile_avatar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  begin
    perform realtime.send(
      jsonb_build_object('id', new.id, 'avatar_url', new.avatar_url),
      'avatar',
      'display-avatars',
      false
    );
  exception when others then
    -- Gagal siar tidak boleh menggagalkan upload foto; videotron tetap tersinkron lewat polling.
    null;
  end;
  return null;
end;
$$;

revoke execute on function public.broadcast_profile_avatar() from public, anon, authenticated;

drop trigger if exists on_profile_avatar_broadcast on public.profiles;
create trigger on_profile_avatar_broadcast
after update of avatar_url on public.profiles
for each row
when (old.avatar_url is distinct from new.avatar_url)
execute function public.broadcast_profile_avatar();

commit;

-- Rollback (bila perlu):
--   drop trigger if exists on_profile_avatar_broadcast on public.profiles;
--   drop function if exists public.broadcast_profile_avatar();
--   drop view if exists public.display_avatars;
-- Verifikasi:
--   select * from public.display_avatars limit 3;
--   select tgname from pg_trigger where tgname = 'on_profile_avatar_broadcast';
