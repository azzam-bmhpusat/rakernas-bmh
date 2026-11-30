-- Videotron (/display): daftar Belum Hadir, progress, dan total hanya role 'peserta'.
-- Kolom role tidak di-grant ke klien (lihat 0010), jadi filter dilakukan di view ini.
-- View berjalan dengan hak pemilik; hanya kolom peserta yang sudah publik yang diekspos.
-- Rollback: drop view if exists public.display_peserta;
create or replace view public.display_peserta as
  select id, nama, perwakilan_daerah, jabatan, kategori
  from public.profiles
  where role = 'peserta' and nama is not null;

grant select on public.display_peserta to anon, authenticated;
