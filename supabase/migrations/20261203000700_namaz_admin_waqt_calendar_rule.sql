-- =====================================================================
-- Al Ahsan Namaz Portal — users only give permission; the admin runs the rest.
--  * jamaat_reminders: one rule for everyone (from the waqt, every N minutes,
--    at most M minutes before the jamaat). With admin_controlled, per-user
--    values are ignored.
--  * Waqt start calendar: Admin -> Waqt calendar writes day-by-day rows into
--    prayer_time_overrides, marked from_calendar so it can rewrite its own
--    month without touching other overrides.
-- Safe to re-run.
-- =====================================================================
insert into public.platform_settings (key, value, is_public) values
  ('jamaat_reminders', '{"admin_controlled": true, "start_from_waqt": true, "repeat_minutes": 5, "max_window_minutes": 120}'::jsonb, true)
on conflict (key) do nothing;

alter table public.prayer_time_overrides add column if not exists from_calendar boolean not null default false;
create index if not exists prayer_time_overrides_calendar_idx
  on public.prayer_time_overrides (location_key, start_date) where from_calendar;
