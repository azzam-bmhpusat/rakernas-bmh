-- Notula rapat: field "Pimpinan rapat" dihapus dari form dan halaman publik.
alter table public.meeting_minutes drop column pimpinan;
