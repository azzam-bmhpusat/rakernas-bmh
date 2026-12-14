-- Data dummy BMH Aceh: 5 galeri kegiatan, 5 materi, 5 notula rapat.
-- Idempoten: baris dilewati bila (tenant, judul) sudah ada.
begin;

insert into public.gallery_albums (tenant_id, judul, tanggal, lokasi, jumlah_foto, cover_path, deskripsi, drive_url, urutan)
select t.id, v.judul, v.tanggal::date, v.lokasi, v.jumlah_foto, v.cover_path, v.deskripsi, 'https://drive.google.com/', v.urutan
from public.tenants t
cross join (values
  ('Pembukaan Rakernas BMH Aceh', '2027-02-01', 'Aula Kantor BMH Aceh', 42, '/galeri-fasilitas-hotel/ruang-acara.png', 'Seremoni pembukaan, sambutan pimpinan, dan doa bersama seluruh peserta.', 2),
  ('Sidang Pleno', '2027-02-01', 'Aula Kantor BMH Aceh', 36, '/galeri-fasilitas-hotel/gedung.jpg', 'Pemaparan evaluasi program dan arah kebijakan BMH Aceh tahun berjalan.', 3),
  ('Sidang Komisi', '2027-02-02', 'Ruang Rapat Lantai 2', 28, '/galeri-fasilitas-hotel/belakang-gedung.jpg', 'Diskusi per komisi untuk menyusun rekomendasi program kerja.', 4),
  ('Ramah Tamah', '2027-02-02', 'Rumah Makan Mitra', 24, '/galeri-fasilitas-hotel/ruang-makan.png', 'Makan malam bersama dan silaturahmi antar pengurus dan relawan.', 5),
  ('Penutupan & Pengesahan', '2027-02-03', 'Aula Kantor BMH Aceh', 51, '/galeri-fasilitas-hotel/kamar.jpg', 'Pengesahan hasil Rakernas dan seremoni penutupan.', 6)
) as v(judul, tanggal, lokasi, jumlah_foto, cover_path, deskripsi, urutan)
where t.slug = 'aceh'
  and not exists (select 1 from public.gallery_albums g where g.tenant_id = t.id and g.judul = v.judul);

insert into public.presentation_materials (tenant_id, judul, pemateri, jabatan, sesi, tanggal, waktu, format, ukuran, deskripsi, drive_url, urutan)
select t.id, v.judul, v.pemateri, v.jabatan, v.sesi, v.tanggal::date, v.waktu, v.format, v.ukuran, v.deskripsi, 'https://drive.google.com/', v.urutan
from public.tenants t
cross join (values
  ('Laporan Kinerja BMH Aceh', 'Kepala BMH Aceh', 'BMH Aceh', 'Sidang Pleno I', '2027-02-01', '09.00–10.00 WIB', 'PDF', '3,1 MB', 'Capaian penghimpunan dan penyaluran BMH Aceh sepanjang tahun berjalan.', 0),
  ('Arah Program Daerah', 'Manajer Program', 'BMH Aceh', 'Sidang Pleno II', '2027-02-01', '13.30–14.30 WIB', 'PPTX', '7,4 MB', 'Prioritas program dakwah, pendidikan, sosial, dan ekonomi untuk tahun depan.', 1),
  ('Strategi Penghimpunan Digital', 'Manajer Penghimpunan', 'BMH Aceh', 'Sidang Komisi A', '2027-02-02', '08.30–09.30 WIB', 'PDF', '2,2 MB', 'Optimasi kanal digital, kampanye daring, dan retensi donatur.', 2),
  ('Penguatan SDM & Relawan', 'Kepala Divisi SDM', 'BMH Aceh', 'Sidang Komisi B', '2027-02-02', '10.00–11.00 WIB', 'PPTX', '4,8 MB', 'Rencana rekrutmen, pembinaan, dan pengembangan kompetensi amil serta relawan.', 3),
  ('Tata Kelola Keuangan', 'Kepala Divisi Keuangan', 'BMH Aceh', 'Sidang Komisi C', '2027-02-02', '13.00–14.00 WIB', 'PDF', '1,6 MB', 'Standar pelaporan, audit syariah, dan akuntabilitas pengelolaan dana.', 4)
) as v(judul, pemateri, jabatan, sesi, tanggal, waktu, format, ukuran, deskripsi, urutan)
where t.slug = 'aceh'
  and not exists (select 1 from public.presentation_materials p where p.tenant_id = t.id and p.judul = v.judul);

insert into public.meeting_minutes (tenant_id, judul, tanggal, waktu, tempat, notulis, jumlah_peserta, sesi, status, drive_url, urutan)
select t.id, v.judul, v.tanggal::date, v.waktu, v.tempat, v.notulis, v.jumlah_peserta, v.sesi::jsonb, v.status, 'https://drive.google.com/', v.urutan
from public.tenants t
cross join (values
  ('Sidang Pleno I', '2027-02-01', '09.00–12.00 WIB', 'Aula Kantor BMH Aceh', 'Sekretariat Rakernas', 64, 'Final',
    '[{"tema":"Laporan Kinerja","pengisi":"Kepala BMH Aceh","isi":"Laporan kinerja tahun berjalan diterima peserta.\nTata tertib Rakernas disahkan."}]', 0),
  ('Sidang Pleno II', '2027-02-01', '13.30–16.00 WIB', 'Aula Kantor BMH Aceh', 'Sekretariat Rakernas', 62, 'Final',
    '[{"tema":"Arah Program","pengisi":"Manajer Program","isi":"Arah kebijakan program disepakati sebagai acuan komisi.\nPeserta dibagi ke tiga komisi."}]', 1),
  ('Komisi A — Program', '2027-02-02', '08.30–12.00 WIB', 'Ruang Rapat Lantai 2', 'Tim Notulis Komisi A', 24, 'Final',
    '[{"tema":"Program Prioritas","pengisi":"Koordinator Komisi A","isi":"Program dakwah pedalaman diperluas.\nTarget penerima manfaat pendidikan dinaikkan."},{"tema":"Evaluasi","pengisi":"Manajer Program","isi":"Evaluasi program dilakukan per semester."}]', 2),
  ('Komisi B — SDM', '2027-02-02', '08.30–12.00 WIB', 'Ruang Rapat Lantai 3', 'Tim Notulis Komisi B', 21, 'Draf',
    '[{"tema":"Pengembangan SDM","pengisi":"Koordinator Komisi B","isi":"Standar kompetensi amil disusun ulang.\nPelatihan relawan dilaksanakan dua kali setahun."}]', 3),
  ('Pleno Penutupan', '2027-02-03', '09.00–11.30 WIB', 'Aula Kantor BMH Aceh', 'Sekretariat Rakernas', 63, 'Draf',
    '[{"tema":"Pengesahan Hasil","pengisi":"Kepala BMH Aceh","isi":"Rekomendasi seluruh komisi disahkan.\nHasil Rakernas menjadi pedoman kerja tahun depan."}]', 4)
) as v(judul, tanggal, waktu, tempat, notulis, jumlah_peserta, status, sesi, urutan)
where t.slug = 'aceh'
  and not exists (select 1 from public.meeting_minutes m where m.tenant_id = t.id and m.judul = v.judul);

commit;
