-- Redesign halaman /publikasi (galeri, materi, notula): data yang dibutuhkan desain baru.
-- 1) Jam sesi materi presentasi.  2) Poin "Keputusan Kunci" notula.  3) Konten desain (hanya tambah, tanpa hapus).
-- Rollback: alter table public.presentation_materials drop column waktu; drop table public.meeting_highlights;
--           lalu hapus baris seed di bawah berdasarkan judul.
begin;

alter table public.presentation_materials
  add column if not exists waktu text not null default '' check (length(waktu) <= 20);

create table if not exists public.meeting_highlights (
  id bigint generated always as identity primary key,
  nilai text not null check (length(btrim(nilai)) between 1 and 20),
  label text not null check (length(btrim(label)) between 1 and 200),
  urutan int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists meeting_highlights_updated_at on public.meeting_highlights;
create trigger meeting_highlights_updated_at before update on public.meeting_highlights
for each row execute function public.set_content_updated_at();

alter table public.meeting_highlights enable row level security;
revoke all on public.meeting_highlights from anon;
grant select, insert, update, delete on public.meeting_highlights to authenticated;
drop policy if exists "authenticated read meeting_highlights" on public.meeting_highlights;
create policy "authenticated read meeting_highlights" on public.meeting_highlights
  for select to authenticated using (true);
drop policy if exists "admin write meeting_highlights" on public.meeting_highlights;
create policy "admin write meeting_highlights" on public.meeting_highlights
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- Seed konten desain (idempoten per judul) ----------------------------------
insert into public.gallery_albums (judul, tanggal, lokasi, jumlah_foto, cover_path, deskripsi, drive_url, urutan)
select * from (values
  ('Pembukaan Rakernas BMH 2026', date '2026-12-04', 'Ballroom Hotel', 86, '/galeri-fasilitas-hotel/ruang-acara.jpg', 'Seremoni pembukaan, sambutan Ketua Umum, dan peluncuran program nasional.', null::text, 0),
  ('Sidang Pleno I', date '2026-12-04', 'Ballroom Hotel', 54, '/galeri-fasilitas-hotel/gedung.jpg', 'Paparan capaian program dan laporan kinerja seluruh perwakilan.', null, 1),
  ('Rapat Komisi Program', date '2026-12-05', 'Ruang Meeting Lt. 2', 72, '/galeri-fasilitas-hotel/belakang-gedung.jpg', 'Diskusi kelompok penyusunan rencana kerja tahun depan.', null, 2),
  ('Malam Silaturahmi', date '2026-12-05', 'Taman Hotel', 98, '/galeri-fasilitas-hotel/kamar.jpg', 'Ramah tamah, penampilan hadroh, dan apresiasi perwakilan terbaik.', null, 3),
  ('Sidang Pleno II & Rekomendasi', date '2026-12-06', 'Ballroom Hotel', 48, '/galeri-fasilitas-hotel/ruang-acara.jpg', 'Pengesahan hasil komisi dan rekomendasi Rakernas.', null, 4),
  ('Penutupan & Foto Bersama', date '2026-12-06', 'Ballroom Hotel', 54, '/galeri-fasilitas-hotel/gedung.jpg', 'Penutupan resmi dan sesi foto bersama seluruh peserta.', null, 5)
) v(judul, tanggal, lokasi, jumlah_foto, cover_path, deskripsi, drive_url, urutan)
where not exists (select 1 from public.gallery_albums g where g.judul = v.judul);

insert into public.presentation_materials (judul, pemateri, jabatan, sesi, tanggal, waktu, format, ukuran, deskripsi, drive_url, urutan)
select * from (values
  ('Keynote: Arah Strategis BMH 2027', 'Ketua Umum', 'Pengurus Pusat', 'Keynote', date '2026-12-04', '08.30', 'PDF', '8,4 MB', 'Arah strategis dan prioritas nasional BMH untuk tahun 2027.', null::text, 0),
  ('Laporan Kinerja Nasional 2026', 'Direktur Eksekutif', 'Pengurus Pusat', 'Sidang Pleno I', date '2026-12-04', '10.00', 'PDF', '5,1 MB', '', null, 1),
  ('Transformasi Digital Penghimpunan', 'Direktur Penghimpunan', 'Pengurus Pusat', 'Sesi Hari 1', date '2026-12-04', '13.30', 'PPTX', '14,2 MB', '', null, 2),
  ('Tata Kelola & Kepatuhan Syariah', 'Dewan Pengawas Syariah', 'BMH', 'Sesi Hari 1', date '2026-12-04', '15.30', 'PDF', '3,7 MB', '', null, 3),
  ('Program Pendidikan & Dakwah', 'Direktur Program', 'Pengurus Pusat', 'Sesi Hari 2', date '2026-12-05', '08.30', 'PDF', '6,9 MB', '', null, 4),
  ('Strategi Ekonomi Umat', 'Kepala Divisi Ekonomi', 'Pengurus Pusat', 'Sesi Hari 2', date '2026-12-05', '10.30', 'PPTX', '11,8 MB', '', null, 5),
  ('Panduan Rapat Komisi', 'Panitia Pengarah', 'Rakernas', 'Sesi Hari 2', date '2026-12-05', '13.30', 'PDF', '1,2 MB', '', null, 6),
  ('Komunikasi & Brand BMH', 'Kepala Divisi Komunikasi', 'Pengurus Pusat', 'Sesi Hari 2', date '2026-12-05', '15.30', 'PDF', '9,3 MB', '', null, 7),
  ('Hasil Sidang Komisi', 'Pimpinan Sidang', 'Rakernas', 'Sesi Hari 3', date '2026-12-06', '08.30', 'PDF', '2,4 MB', '', null, 8),
  ('Rekomendasi Rakernas 2026', 'Tim Perumus', 'Rakernas', 'Sesi Hari 3', date '2026-12-06', '10.00', 'PDF', '1,8 MB', '', null, 9),
  ('Rencana Kerja Nasional 2027', 'Direktur Eksekutif', 'Pengurus Pusat', 'Sesi Hari 3', date '2026-12-06', '11.00', 'PPTX', '12,6 MB', '', null, 10),
  ('Penutupan & Arahan Ketua Umum', 'Ketua Umum', 'Pengurus Pusat', 'Penutupan', date '2026-12-06', '11.45', 'PDF', '4,0 MB', '', null, 11)
) v(judul, pemateri, jabatan, sesi, tanggal, waktu, format, ukuran, deskripsi, drive_url, urutan)
where not exists (select 1 from public.presentation_materials m where m.judul = v.judul);

insert into public.meeting_minutes (judul, tanggal, waktu, tempat, pimpinan, notulis, jumlah_peserta, keputusan, status, drive_url, urutan)
select * from (values
  ('Sidang Pleno I — Laporan Kinerja', date '2026-12-04', '10.00–12.00', 'Ballroom Hotel', 'Ketua Umum', 'Sekretaris Jenderal', 214,
    array['Laporan kinerja nasional 2026 diterima secara aklamasi.', 'Target penghimpunan 2027 naik 18% dari realisasi 2026.'], 'Final', null::text, 0),
  ('Rapat Pimpinan Wilayah', date '2026-12-04', '19.30–21.30', 'Ruang Meeting Lt. 2', 'Direktur Eksekutif', 'Kabag Sekretariat', 42,
    array['Pembagian wilayah koordinasi menjadi 6 regional.', 'Rapat koordinasi regional digelar tiap triwulan.'], 'Final', null, 1),
  ('Komisi A — Program & Pendayagunaan', date '2026-12-05', '08.30–12.00', 'Ruang Komisi A', 'Direktur Program', 'Staf Program', 68,
    array['Program prioritas 2027: pendidikan, dakwah, ekonomi umat.', 'Standar laporan dampak program diseragamkan.'], 'Final', null, 2),
  ('Komisi B — Penghimpunan & Kemitraan', date '2026-12-05', '08.30–12.00', 'Ruang Komisi B', 'Direktur Penghimpunan', 'Staf Penghimpunan', 71,
    array['Kanal digital ditargetkan 40% dari total penghimpunan.', 'Program kemitraan korporat diperluas ke 12 provinsi.'], 'Final', null, 3),
  ('Komisi C — Organisasi & SDM', date '2026-12-05', '13.30–16.00', 'Ruang Komisi C', 'Kepala Divisi SDM', 'Staf SDM', 63,
    array['Rancangan jenjang karier amil dibahas, finalisasi di pleno.'], 'Draf', null, 4),
  ('Sidang Pleno II — Rekomendasi', date '2026-12-06', '08.30–11.00', 'Ballroom Hotel', 'Ketua Umum', 'Sekretaris Jenderal', 210,
    array['Rekomendasi Rakernas 2026 disahkan dengan catatan redaksional.'], 'Draf', null, 5)
) v(judul, tanggal, waktu, tempat, pimpinan, notulis, jumlah_peserta, keputusan, status, drive_url, urutan)
where not exists (select 1 from public.meeting_minutes n where n.judul = v.judul);

insert into public.meeting_highlights (nilai, label, urutan)
select * from (values
  ('18%', 'Kenaikan target penghimpunan 2027', 0),
  ('6', 'Regional koordinasi baru', 1),
  ('40%', 'Target porsi kanal digital', 2)
) v(nilai, label, urutan)
where not exists (select 1 from public.meeting_highlights h where h.label = v.label);

commit;
