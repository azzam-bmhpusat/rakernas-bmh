-- Ganti nama role: 'direktur' -> 'direksi_pengurus' (Direksi & Pengurus),
-- 'pengurus' -> 'pengawas_pembina' (Pengawas & Pembina). Hak akses tidak berubah.
-- RENAME VALUE ikut memindahkan semua baris profiles.role yang sudah ada.
alter type public.app_role rename value 'direktur' to 'direksi_pengurus';
alter type public.app_role rename value 'pengurus' to 'pengawas_pembina';
