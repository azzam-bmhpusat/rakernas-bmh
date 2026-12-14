-- footer_url kini adalah WhatsApp panitia per daerah. Baris lama yang bukan tautan WhatsApp
-- (mis. https://bmh.or.id) diganti dengan WhatsApp BMH Pusat; admin daerah menggantinya di Pengaturan Website.
begin;

update public.event_settings es
set footer_url = coalesce(
  (select p.footer_url
     from public.event_settings p
     join public.tenants t on t.id = p.tenant_id and t.is_pusat
    where p.footer_url ~ '^https://(wa\.me|api\.whatsapp\.com|wa\.link|chat\.whatsapp\.com)(/|\?|$)'
    limit 1),
  'https://wa.me/6289517795206'
)
where es.footer_url !~ '^https://(wa\.me|api\.whatsapp\.com|wa\.link|chat\.whatsapp\.com)(/|\?|$)';

commit;
