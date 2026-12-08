-- Notula rapat: "Pokok Keputusan" (text[]) diganti daftar sesi [{tema, pengisi, isi}].

alter table public.meeting_minutes
  add column sesi jsonb not null default '[]'::jsonb
  check (jsonb_typeof(sesi) = 'array' and jsonb_array_length(sesi) <= 50);

-- Pindahkan poin keputusan lama (abaikan placeholder '-') menjadi satu sesi.
update public.meeting_minutes m
set sesi = jsonb_build_array(jsonb_build_object(
  'tema', 'Pokok Keputusan',
  'pengisi', '-',
  'isi', array_to_string(p.poin, E'\n')
))
from (
  select id, array_agg(btrim(k) order by ord) as poin
  from public.meeting_minutes, unnest(keputusan) with ordinality as u(k, ord)
  where btrim(k) not in ('', '-')
  group by id
) p
where p.id = m.id;

alter table public.meeting_minutes drop column keputusan;
