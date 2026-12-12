-- Migrasi 0041:
-- 1. Bucket Storage 'konten-media' (publik, batas 1 MB untuk gambar WebP/JPG/PNG ringan).
-- 2. Seed default Fasilitas (5 item) & Jelajah Sekitar (13 item) untuk semua 38 tenant.
-- 3. Trigger tenant baru otomatis menerima Dress Code + Fasilitas + Jelajah Sekitar.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('konten-media', 'konten-media', true, 1048576, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can view konten-media" on storage.objects;
create policy "Public can view konten-media"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'konten-media');

-- Seed 5 item Fasilitas default untuk setiap tenant yang belum memiliki facility_items.
insert into public.facility_items (tenant_id, caption, description, image_path, credit, urutan)
select t.id, v.caption, v.description, v.image_path, v.credit, v.urutan
from public.tenants t
cross join (
  values
    ('Gedung', '', '/galeri-fasilitas-hotel/gedung.jpg', '', 1),
    ('Ruang Acara', '', '/galeri-fasilitas-hotel/ruang-acara.png', '', 2),
    ('Ruang Makan', '', '/galeri-fasilitas-hotel/ruang-makan.png', '', 3),
    ('Kamar', '', '/galeri-fasilitas-hotel/kamar.jpg', '', 4),
    ('Belakang Gedung', '', '/galeri-fasilitas-hotel/belakang-gedung.jpg', '', 5)
) as v(caption, description, image_path, credit, urutan)
where not exists (
  select 1 from public.facility_items f where f.tenant_id = t.id
);

-- Seed 13 item Jelajah Sekitar default untuk setiap tenant yang belum memiliki explore_items.
insert into public.explore_items (tenant_id, caption, description, image_path, maps_query, highlights, credit, urutan)
select t.id, v.caption, v.description, v.image_path, v.maps_query, v.highlights::jsonb, v.credit, v.urutan
from public.tenants t
cross join (
  values
    (
      'M Bloc Space',
      '',
      '/galeri-jakarta-explore/m-bloc-space.jpg',
      'M Bloc Space, Jl. Panglima Polim, Jakarta Selatan',
      '["Panggung musik & seni","Kafe, restoran & bar","Galeri seni","M Bloc Market (produk UMKM)","Bekas kompleks Peruri"]',
      'Foto: VulcanSphere / CC BY 4.0, Wikimedia Commons',
      1
    ),
    (
      'Little Tokyo (Melawai)',
      'Jalan Melawai di sekitar Blok M Square. Deretan restoran Jepang, lampion, dan papan nama beraksara Jepang. Paling ramai sore sampai malam, sekaligus spot foto favorit.',
      '/galeri-jakarta-explore/little-tokyo-melawai.jpg',
      'Little Tokyo Blok M, Jl. Melawai, Jakarta Selatan',
      '["Deretan restoran Jepang","Lampion & papan aksara Jepang","Spot foto favorit","Ramai sore–malam"]',
      'Foto: 世書 名付 / CC BY 2.0, Wikimedia Commons',
      2
    ),
    (
      'Blok M Square',
      'Mall lama yang sudah jadi identitas kawasan sejak era Ali Sadikin. Masih ramai untuk belanja, kuliner, dan lantai kaset serta vinyl.',
      '/galeri-jakarta-explore/blok-m-square.jpg',
      'Blok M Square, Jakarta Selatan',
      '["Belanja","Kuliner","Lantai kaset & vinyl","Ikon kawasan Blok M"]',
      'Foto: VulcanSphere / CC BY 4.0, Wikimedia Commons',
      3
    ),
    (
      'Blok M Hub',
      'Wajah baru yang menghubungkan MRT dan Terminal TransJakarta. Banyak gerai makan dan minuman; jadi titik transit sekaligus tempat nongkrong.',
      '/galeri-jakarta-explore/blok-m-hub.jpg',
      'Blok M Hub Gojek',
      '["Penghubung MRT & Terminal TransJakarta","Gerai makan & minuman","Tempat nongkrong","Di bawah Terminal Blok M"]',
      'Foto: RasyaAbhirama13 / CC BY-SA 4.0, Wikimedia Commons',
      4
    ),
    (
      'Masjid Agung Al-Azhar',
      '',
      '/galeri-jakarta-explore/masjid-agung-al-azhar.jpg',
      'Masjid Agung Al-Azhar Jakarta',
      '["Shalat berjamaah & Jumat","Masjid bersejarah (1953–1958)","Milik Yayasan Pesantren Islam Al-Azhar"]',
      'Foto: Rhmtdns / CC BY-SA 4.0, Wikimedia Commons',
      5
    ),
    (
      'Taman Literasi Martha Christina Tiahahu',
      'Taman kota yang direvitalisasi, buka 24 jam, sekitar 2 menit jalan kaki dari MRT. Ada kolam, plaza, ruang baca, dan sering jadi tempat acara. Cocok untuk duduk santai tanpa biaya.',
      '/galeri-jakarta-explore/taman-literasi.jpg',
      'Taman Literasi Martha Christina Tiahahu, Jakarta Selatan',
      '["Kolam & plaza","Ruang baca","Sering ada acara","Buka 24 jam","Gratis"]',
      'Foto: RasyaAbhirama13 / CC BY-SA 4.0, Wikimedia Commons',
      6
    ),
    (
      'Taman Bendera Pusaka',
      'Ruang hijau besar (sekitar 5,5 hektare) hasil penggabungan Taman Ayodya, Taman Langsat, dan Taman Leuser, diresmikan Maret 2026. Zona Danau Ayodya tetap jadi ikonnya untuk jalan-jalan dan piknik. Gratis.',
      '/galeri-jakarta-explore/taman-bendera-pusaka.jpg',
      'Taman Bendera Pusaka',
      '["Danau Ayodya","Amfiteater tepi danau","Jalan-jalan & piknik","Ruang hijau ±5,5 ha","Gratis"]',
      'Foto: RasyaAbhirama13 / CC BY-SA 4.0, Wikimedia Commons',
      7
    ),
    (
      'Stasiun MRT Senayan',
      '',
      '/galeri-jakarta-explore/stasiun-mrt-senayan.jpg',
      'Stasiun MRT Senayan Mastercard, Jakarta',
      '["Stasiun bawah tanah","Dekat fX Senayan & Ratu Plaza","Dekat Halte Bundaran Senayan"]',
      'Foto: Vulphere / CC BY 4.0, Wikimedia Commons',
      8
    ),
    (
      'Stadion Utama Gelora Bung Karno',
      'Stadion utama di kompleks olahraga Senayan, sekitar 5 km dari Blok M (MRT turun di Istora Mandiri atau Senayan). Area luarnya ramai sejak subuh untuk lari pagi dan olahraga, terutama akhir pekan.',
      '/galeri-jakarta-explore/gbk.jpg',
      'Stadion Utama Gelora Bung Karno, Jakarta',
      '["Lari pagi di jogging track keliling stadion","Hutan Kota GBK","Senam & komunitas olahraga (Plaza Timur/Barat)","Stadion Utama: sepak bola & konser","Istora, Akuatik & lapangan tenis"]',
      'Foto: Nodanodaboo / CC BY-SA 4.0, Wikimedia Commons',
      9
    ),
    (
      'MRT Jakarta di Stasiun ASEAN',
      '',
      '/galeri-jakarta-explore/stasiun-mrt-asean.jpg',
      'Stasiun MRT ASEAN',
      '["Stasiun layang","Terhubung ke Halte CSW (TransJakarta)","Dekat Sekretariat ASEAN"]',
      'Foto: VulcanSphere / CC BY 4.0, Wikimedia Commons',
      10
    ),
    (
      'Stasiun MRT Blok M',
      '',
      '/galeri-jakarta-explore/stasiun-mrt-blok-m.jpg',
      'Stasiun MRT Blok M BCA, Jakarta',
      '["Terhubung langsung ke Blok M Plaza","Stasiun layang di Jl. Panglima Polim","Dekat Terminal Blok M"]',
      'Foto: VulcanSphere / CC BY 4.0, Wikimedia Commons',
      11
    ),
    (
      'Blok M Plaza',
      '',
      '/galeri-jakarta-explore/blok-m-plaza.jpg',
      'Blok M Plaza',
      '["7 lantai area belanja","Fesyen & kebutuhan harian","Jajanan & kuliner","Terhubung ke MRT Blok M"]',
      'Foto: Vulphere / CC BY 4.0, Wikimedia Commons',
      12
    ),
    (
      'Terminal Blok M',
      '',
      '/galeri-jakarta-explore/terminal-blok-m.jpg',
      'Terminal Blok M',
      '["Rute-rute TransJakarta","Bus TransJabodetabek & JR Connexion","Bus ke Bandara Soekarno-Hatta","Blok M Hub di bawah tanah"]',
      'Foto: Aqilla Rahmi / CC0, Wikimedia Commons',
      13
    )
) as v(caption, description, image_path, maps_query, highlights, credit, urutan)
where not exists (
  select 1 from public.explore_items e where e.tenant_id = t.id
);

-- Perluas fungsi trigger tenant baru agar otomatis mengisi Dress Code, Fasilitas, dan Jelajah Sekitar.
create or replace function public.seed_default_dresscode_for_tenant()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.site_content_settings (
    tenant_id,
    dresscode_note,
    facility_title,
    explore_title,
    explore_subtitle,
    show_jam_ramai
  )
  values (
    new.id,
    'Songkok Nasional di setiap sesi',
    'Fasilitas Hotel',
    case when new.is_pusat then 'Jelajah Sekitar Blok M' else 'Jelajah Sekitar' end,
    case when new.is_pusat then 'Blok M, Jakarta Selatan' else '' end,
    new.is_pusat
  )
  on conflict (tenant_id) do nothing;

  insert into public.dresscode_items (tenant_id, day_label, description, image_path, urutan)
  values
    (new.id, 'Hari Pertama', 'Kemeja lengan panjang + Jas + Songkok Nasional.', '/dresscode/1.png', 1),
    (new.id, 'Hari Kedua', 'Baju koko + Songkok Nasional.', '/dresscode/2.png', 2),
    (new.id, 'Hari Ketiga', 'Batik lengan panjang + Songkok Nasional.', '/dresscode/3.png', 3);

  insert into public.facility_items (tenant_id, caption, description, image_path, credit, urutan)
  values
    (new.id, 'Gedung', '', '/galeri-fasilitas-hotel/gedung.jpg', '', 1),
    (new.id, 'Ruang Acara', '', '/galeri-fasilitas-hotel/ruang-acara.png', '', 2),
    (new.id, 'Ruang Makan', '', '/galeri-fasilitas-hotel/ruang-makan.png', '', 3),
    (new.id, 'Kamar', '', '/galeri-fasilitas-hotel/kamar.jpg', '', 4),
    (new.id, 'Belakang Gedung', '', '/galeri-fasilitas-hotel/belakang-gedung.jpg', '', 5);

  insert into public.explore_items (tenant_id, caption, description, image_path, maps_query, highlights, credit, urutan)
  values
    (new.id, 'M Bloc Space', '', '/galeri-jakarta-explore/m-bloc-space.jpg', 'M Bloc Space, Jl. Panglima Polim, Jakarta Selatan', '["Panggung musik & seni","Kafe, restoran & bar","Galeri seni","M Bloc Market (produk UMKM)","Bekas kompleks Peruri"]'::jsonb, 'Foto: VulcanSphere / CC BY 4.0, Wikimedia Commons', 1),
    (new.id, 'Little Tokyo (Melawai)', 'Jalan Melawai di sekitar Blok M Square. Deretan restoran Jepang, lampion, dan papan nama beraksara Jepang. Paling ramai sore sampai malam, sekaligus spot foto favorit.', '/galeri-jakarta-explore/little-tokyo-melawai.jpg', 'Little Tokyo Blok M, Jl. Melawai, Jakarta Selatan', '["Deretan restoran Jepang","Lampion & papan aksara Jepang","Spot foto favorit","Ramai sore–malam"]'::jsonb, 'Foto: 世書 名付 / CC BY 2.0, Wikimedia Commons', 2),
    (new.id, 'Blok M Square', 'Mall lama yang sudah jadi identitas kawasan sejak era Ali Sadikin. Masih ramai untuk belanja, kuliner, dan lantai kaset serta vinyl.', '/galeri-jakarta-explore/blok-m-square.jpg', 'Blok M Square, Jakarta Selatan', '["Belanja","Kuliner","Lantai kaset & vinyl","Ikon kawasan Blok M"]'::jsonb, 'Foto: VulcanSphere / CC BY 4.0, Wikimedia Commons', 3),
    (new.id, 'Blok M Hub', 'Wajah baru yang menghubungkan MRT dan Terminal TransJakarta. Banyak gerai makan dan minuman; jadi titik transit sekaligus tempat nongkrong.', '/galeri-jakarta-explore/blok-m-hub.jpg', 'Blok M Hub Gojek', '["Penghubung MRT & Terminal TransJakarta","Gerai makan & minuman","Tempat nongkrong","Di bawah Terminal Blok M"]'::jsonb, 'Foto: RasyaAbhirama13 / CC BY-SA 4.0, Wikimedia Commons', 4),
    (new.id, 'Masjid Agung Al-Azhar', '', '/galeri-jakarta-explore/masjid-agung-al-azhar.jpg', 'Masjid Agung Al-Azhar Jakarta', '["Shalat berjamaah & Jumat","Masjid bersejarah (1953–1958)","Milik Yayasan Pesantren Islam Al-Azhar"]'::jsonb, 'Foto: Rhmtdns / CC BY-SA 4.0, Wikimedia Commons', 5),
    (new.id, 'Taman Literasi Martha Christina Tiahahu', 'Taman kota yang direvitalisasi, buka 24 jam, sekitar 2 menit jalan kaki dari MRT. Ada kolam, plaza, ruang baca, dan sering jadi tempat acara. Cocok untuk duduk santai tanpa biaya.', '/galeri-jakarta-explore/taman-literasi.jpg', 'Taman Literasi Martha Christina Tiahahu, Jakarta Selatan', '["Kolam & plaza","Ruang baca","Sering ada acara","Buka 24 jam","Gratis"]'::jsonb, 'Foto: RasyaAbhirama13 / CC BY-SA 4.0, Wikimedia Commons', 6),
    (new.id, 'Taman Bendera Pusaka', 'Ruang hijau besar (sekitar 5,5 hektare) hasil penggabungan Taman Ayodya, Taman Langsat, dan Taman Leuser, diresmikan Maret 2026. Zona Danau Ayodya tetap jadi ikonnya untuk jalan-jalan dan piknik. Gratis.', '/galeri-jakarta-explore/taman-bendera-pusaka.jpg', 'Taman Bendera Pusaka', '["Danau Ayodya","Amfiteater tepi danau","Jalan-jalan & piknik","Ruang hijau ±5,5 ha","Gratis"]'::jsonb, 'Foto: RasyaAbhirama13 / CC BY-SA 4.0, Wikimedia Commons', 7),
    (new.id, 'Stasiun MRT Senayan', '', '/galeri-jakarta-explore/stasiun-mrt-senayan.jpg', 'Stasiun MRT Senayan Mastercard, Jakarta', '["Stasiun bawah tanah","Dekat fX Senayan & Ratu Plaza","Dekat Halte Bundaran Senayan"]'::jsonb, 'Foto: Vulphere / CC BY 4.0, Wikimedia Commons', 8),
    (new.id, 'Stadion Utama Gelora Bung Karno', 'Stadion utama di kompleks olahraga Senayan, sekitar 5 km dari Blok M (MRT turun di Istora Mandiri atau Senayan). Area luarnya ramai sejak subuh untuk lari pagi dan olahraga, terutama akhir pekan.', '/galeri-jakarta-explore/gbk.jpg', 'Stadion Utama Gelora Bung Karno, Jakarta', '["Lari pagi di jogging track keliling stadion","Hutan Kota GBK","Senam & komunitas olahraga (Plaza Timur/Barat)","Stadion Utama: sepak bola & konser","Istora, Akuatik & lapangan tenis"]'::jsonb, 'Foto: Nodanodaboo / CC BY-SA 4.0, Wikimedia Commons', 9),
    (new.id, 'MRT Jakarta di Stasiun ASEAN', '', '/galeri-jakarta-explore/stasiun-mrt-asean.jpg', 'Stasiun MRT ASEAN', '["Stasiun layang","Terhubung ke Halte CSW (TransJakarta)","Dekat Sekretariat ASEAN"]'::jsonb, 'Foto: VulcanSphere / CC BY 4.0, Wikimedia Commons', 10),
    (new.id, 'Stasiun MRT Blok M', '', '/galeri-jakarta-explore/stasiun-mrt-blok-m.jpg', 'Stasiun MRT Blok M BCA, Jakarta', '["Terhubung langsung ke Blok M Plaza","Stasiun layang di Jl. Panglima Polim","Dekat Terminal Blok M"]'::jsonb, 'Foto: VulcanSphere / CC BY 4.0, Wikimedia Commons', 11),
    (new.id, 'Blok M Plaza', '', '/galeri-jakarta-explore/blok-m-plaza.jpg', 'Blok M Plaza', '["7 lantai area belanja","Fesyen & kebutuhan harian","Jajanan & kuliner","Terhubung ke MRT Blok M"]'::jsonb, 'Foto: Vulphere / CC BY 4.0, Wikimedia Commons', 12),
    (new.id, 'Terminal Blok M', '', '/galeri-jakarta-explore/terminal-blok-m.jpg', 'Terminal Blok M', '["Rute-rute TransJakarta","Bus TransJabodetabek & JR Connexion","Bus ke Bandara Soekarno-Hatta","Blok M Hub di bawah tanah"]'::jsonb, 'Foto: Aqilla Rahmi / CC0, Wikimedia Commons', 13);

  return new;
end;
$$;
