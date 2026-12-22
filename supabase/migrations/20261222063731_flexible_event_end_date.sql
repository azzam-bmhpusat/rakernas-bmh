-- Keep untouched schedules and their updated_at values intact. Older clients can
-- still omit end_date. New saves always include the inclusive WIB calendar date.
alter table public.event_settings
  add column end_date date,
  drop constraint event_settings_check,
  add constraint event_settings_schedule_check check (
    (end_date is null or (
      isfinite(end_date) and end_date >= (starts_at at time zone 'Asia/Jakarta')::date
    ))
    and (ends_at is null or (
      isfinite(ends_at) and ends_at > starts_at
      and (end_date is null or (ends_at at time zone 'Asia/Jakarta')::date = end_date)
    ))
  );
