-- Foto kontributor /publikasi/foto-galeri-kegiatan/kontributor.
-- Semua akun yang boleh membuka galeri (aturan ProfileGate) bisa mengirim foto; tampil langsung tanpa persetujuan.
-- Baca: authenticated. Tulis: server action + service role (tanpa policy insert/update untuk klien).
-- Hapus: hanya admin (public.is_admin()).
-- File disimpan di bucket publik 'konten' (0022) dengan prefix kontribusi/<user_id>/.
begin;

create table public.gallery_contributions (
  id bigint generated always as identity primary key,
  uploader_id uuid references public.profiles(id) on delete set null,
  -- Salinan nama saat mengunggah: tetap tampil walau profil diubah/dihapus.
  uploader_name text not null check (char_length(btrim(uploader_name)) between 1 and 120),
  storage_path text not null unique check (storage_path like 'kontribusi/%'),
  created_at timestamptz not null default now()
);
create index gallery_contributions_created_idx on public.gallery_contributions (created_at desc);

alter table public.gallery_contributions enable row level security;
revoke all on public.gallery_contributions from anon;
grant select, delete on public.gallery_contributions to authenticated;
-- Default privileges Supabase memberi authenticated semua hak; RLS tidak mencakup TRUNCATE.
revoke insert, update, truncate, references, trigger on public.gallery_contributions from authenticated;

create policy "authenticated read gallery_contributions" on public.gallery_contributions
  for select to authenticated using (true);
create policy "admin delete gallery_contributions" on public.gallery_contributions
  for delete to authenticated using ((select public.is_admin()));

commit;

-- Rollback:
-- begin;
-- drop table if exists public.gallery_contributions;
-- -- Objek storage: hapus manual prefix kontribusi/ di bucket 'konten' bila perlu.
-- commit;

-- Verifikasi:
-- select count(*) from public.gallery_contributions;
-- select policyname, cmd from pg_policies where tablename = 'gallery_contributions';
