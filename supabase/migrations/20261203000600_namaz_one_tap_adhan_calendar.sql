-- =====================================================================
-- Al Ahsan Namaz Portal — one-tap reminders, adhan at the start of the waqt,
-- reminders every few minutes from the waqt until the jamaat, a date-wise
-- jamaat calendar managed by admins, a default mosque, and the "preparing"
-- answer. Additive and safe to re-run.
-- =====================================================================

-- ---------- jamaat_preferences: start reminding at the waqt ----------
-- Existing rows keep their "N minutes before the jamaat" behaviour; new rows
-- (and everyone who taps "Turn on reminders") start at the waqt.
alter table public.jamaat_preferences add column if not exists start_from_waqt boolean not null default false;
alter table public.jamaat_preferences alter column start_from_waqt set default true;

-- ---------- jamaat_responses: "preparing" (getting ready) ----------
alter table public.jamaat_responses drop constraint if exists jamaat_responses_response_check;
alter table public.jamaat_responses add constraint jamaat_responses_response_check
  check (response in ('going', 'later', 'prayed', 'preparing'));

-- ---------- mosques: one default mosque chosen by the admin ----------
-- Users who have not picked a mosque follow this one automatically.
alter table public.mosques add column if not exists is_default boolean not null default false;
create unique index if not exists uq_mosques_one_default on public.mosques (is_default) where is_default;

-- ---------- mosque_jamaat_calendar: date-wise jamaat times ----------
-- A row changes a mosque's jamaat times for one date (only the prayers it
-- lists); every other day uses the mosque's usual times.
create table if not exists public.mosque_jamaat_calendar (
  id uuid primary key default gen_random_uuid(),
  mosque_id uuid not null references public.mosques(id) on delete cascade,
  jamaat_date date not null,
  jamaat_times jsonb not null default '{}'::jsonb,
  note text check (note is null or length(note) <= 200),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (mosque_id, jamaat_date)
);
create index if not exists idx_mosque_jamaat_calendar_date on public.mosque_jamaat_calendar (jamaat_date);

drop trigger if exists trg_mosque_jamaat_calendar_updated on public.mosque_jamaat_calendar;
create trigger trg_mosque_jamaat_calendar_updated before update on public.mosque_jamaat_calendar
  for each row execute function public.set_updated_at();
alter table public.mosque_jamaat_calendar enable row level security;

drop policy if exists mosque_jamaat_calendar_read on public.mosque_jamaat_calendar;
create policy mosque_jamaat_calendar_read on public.mosque_jamaat_calendar for select to anon, authenticated using (true);
drop policy if exists mosque_jamaat_calendar_admin_write on public.mosque_jamaat_calendar;
create policy mosque_jamaat_calendar_admin_write on public.mosque_jamaat_calendar for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop trigger if exists trg_mosque_jamaat_calendar_audit on public.mosque_jamaat_calendar;
create trigger trg_mosque_jamaat_calendar_audit after insert or update or delete on public.mosque_jamaat_calendar
  for each row execute function public.audit_admin_change();
grant select on public.mosque_jamaat_calendar to anon, authenticated;
grant insert, update, delete on public.mosque_jamaat_calendar to authenticated;

-- ---------- adhan settings (public, super admin edits) ----------
insert into public.platform_settings (key, value, is_public) values
  ('adhan', '{"enabled": true, "audio_url": "/namaz-adhan.mp3"}'::jsonb, true)
on conflict (key) do nothing;

-- ---------- templates ----------
insert into public.notification_templates (template_key, language, title, body) values
  ('jamaat_adhan', 'bn', '🕌 {{prayer}}-এর আজান হয়েছে — হাইয়া আলাস সালাহ',
   'আসসালামু আলাইকুম। নামাজের দিকে আসুন, কল্যাণের দিকে আসুন। {{location}}-এ {{prayer}}-এর জামাত {{time}}-এ, আর {{minutes}} মিনিট বাকি। অজু করে প্রস্তুত হয়ে নিন।'),
  ('jamaat_adhan', 'en', '🕌 It''s time for {{prayer}} — come to prayer',
   'Assalamu alaikum. Come to prayer, come to success. {{prayer}} jamaat at {{location}} is at {{time}}, {{minutes}} minutes from now. Make wudu and get ready.')
on conflict (template_key, language) do nothing;

insert into public.email_templates (template_key, language, subject, html_body, text_body)
select n.template_key, n.language, n.title,
  '<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:auto;padding:24px;border:1px solid #e5e7eb;border-radius:12px">'
  || '<h2 style="color:#4A90E2;margin:0 0 12px">' || n.title || '</h2><p style="font-size:16px;color:#333">' || n.body || '</p>'
  || '<p style="margin:20px 0">'
  || '<a href="{{preparing_url}}" style="display:inline-block;background:#16a34a;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none;margin:4px">'
  || case when n.language = 'en' then '🧎 Getting ready' else '🧎 প্রস্তুত হচ্ছি' end || '</a>'
  || '<a href="{{later_url}}" style="display:inline-block;background:#f3f4f6;color:#111;padding:10px 16px;border-radius:8px;text-decoration:none;margin:4px">'
  || case when n.language = 'en' then '⏰ I''ll pray later' else '⏰ পরে পড়ব' end || '</a></p>'
  || '<p style="font-size:12px;color:#6b7280;margin-top:24px">আল আহসান নামাজ পোর্টাল · Al Ahsan Namaz Portal<br>'
  || '<a href="{{manage_url}}">নোটিফিকেশন সেটিংস / Notification settings</a></p></div>',
  n.body || E'\n\n{{preparing_url}}\n\n{{manage_url}}'
from public.notification_templates n
where n.template_key = 'jamaat_adhan'
on conflict (template_key, language) do nothing;
