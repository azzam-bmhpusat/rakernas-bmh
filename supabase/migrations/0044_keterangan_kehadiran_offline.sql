-- Keterangan kehadiran dihapus dari antarmuka: semua peserta hadir langsung (offline).
-- Kolom dipertahankan agar data lama aman; nilai diseragamkan dan default diubah menjadi 'offline'.
begin;

update public.profiles
set keterangan_kehadiran = 'offline'
where keterangan_kehadiran is distinct from 'offline';

alter table public.profiles
  alter column keterangan_kehadiran set default 'offline';

commit;
