-- Migrasi 0046:
-- 1. Bucket Storage 'materi-presentasi' (publik, maks 50 MB, PDF/PPT/PPTX).
-- 2. Kolom source_type ('upload' | 'link'), file_path, file_name pada public.presentation_materials.
-- 3. Perbarui constraint format ('PDF', 'PPT', 'PPTX', 'LINK') dan drive_url (http/https).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'materi-presentasi',
  'materi-presentasi',
  true,
  52428800,
  array[
    'application/pdf',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ]
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can view materi-presentasi" on storage.objects;
create policy "Public can view materi-presentasi"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'materi-presentasi');

alter table public.presentation_materials
  add column if not exists source_type text not null default 'link',
  add column if not exists file_path text null,
  add column if not exists file_name text null;

alter table public.presentation_materials
  drop constraint if exists presentation_materials_source_type_check,
  add constraint presentation_materials_source_type_check
    check (source_type in ('upload', 'link'));

alter table public.presentation_materials
  drop constraint if exists presentation_materials_file_path_check,
  add constraint presentation_materials_file_path_check
    check (file_path is null or length(btrim(file_path)) between 1 and 500);

alter table public.presentation_materials
  drop constraint if exists presentation_materials_file_name_check,
  add constraint presentation_materials_file_name_check
    check (file_name is null or length(btrim(file_name)) between 1 and 255);

alter table public.presentation_materials
  drop constraint if exists presentation_materials_format_check,
  add constraint presentation_materials_format_check
    check (format in ('PDF', 'PPT', 'PPTX', 'LINK'));

alter table public.presentation_materials
  drop constraint if exists presentation_materials_drive_url_check,
  add constraint presentation_materials_drive_url_check
    check (drive_url is null or drive_url ~ '^https?://[^/[:space:]]+');
