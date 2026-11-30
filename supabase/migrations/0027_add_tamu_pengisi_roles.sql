-- Role baru 'tamu_undangan' & 'pengisi_acara': hak akses sama dengan 'direktur' (semua halaman situs
-- tanpa syarat profil, tanpa dashboard admin). is_admin() tetap hanya menerima 'admin'.
alter type public.app_role add value if not exists 'tamu_undangan';
alter type public.app_role add value if not exists 'pengisi_acara';
