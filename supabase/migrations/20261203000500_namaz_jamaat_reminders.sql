-- =====================================================================
-- Al Ahsan Namaz Portal — jamaat (congregation) reminders
-- Mosques with jamaat times (admin managed), each user's jamaat settings,
-- and the user's answer to each reminder ("going" / "later" / "prayed").
-- Additive only. Jamaat time format per prayer: "HH:MM" or "+N" (N minutes
-- after the waqt begins), keys: fajr, dhuhr, asr, maghrib, isha, jumuah.
-- =====================================================================

-- ---------- mosques ----------
create table if not exists public.mosques (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 120),
  area text,
  jamaat_times jsonb not null default '{}'::jsonb,
  note text,
  is_active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- jamaat_preferences (one row per user) ----------
create table if not exists public.jamaat_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  enabled boolean not null default false,
  mosque_id uuid references public.mosques(id) on delete set null,
  custom_times jsonb not null default '{}'::jsonb,   -- user's own times, win over the mosque's
  lead_minutes integer not null default 30 check (lead_minutes in (15, 30, 45, 60)),
  repeat_minutes integer not null default 5 check (repeat_minutes in (5, 10)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- jamaat_responses (one answer per user/date/prayer) ----------
create table if not exists public.jamaat_responses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  prayer_date date not null,
  prayer public.prayer_name not null check (prayer <> 'sunrise'),
  response text not null check (response in ('going', 'later', 'prayed')),
  responded_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, prayer_date, prayer)
);
create index if not exists idx_jamaat_responses_user_date on public.jamaat_responses (user_id, prayer_date desc);

do $$
declare t text;
begin
  foreach t in array array['mosques', 'jamaat_preferences', 'jamaat_responses']
  loop
    execute format('drop trigger if exists trg_%1$s_updated on public.%1$I', t);
    execute format('create trigger trg_%1$s_updated before update on public.%1$I for each row execute function public.set_updated_at()', t);
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- mosques: everyone reads active mosques; admins manage them (audited)
drop policy if exists mosques_read on public.mosques;
create policy mosques_read on public.mosques for select to anon, authenticated
  using (is_active or public.is_admin());
drop policy if exists mosques_admin_write on public.mosques;
create policy mosques_admin_write on public.mosques for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop trigger if exists trg_mosques_audit on public.mosques;
create trigger trg_mosques_audit after insert or update or delete on public.mosques
  for each row execute function public.audit_admin_change();

-- jamaat_preferences and jamaat_responses: private to the user
revoke all on public.jamaat_preferences, public.jamaat_responses from anon;
do $$
declare t text;
begin
  foreach t in array array['jamaat_preferences', 'jamaat_responses']
  loop
    execute format('drop policy if exists %1$s_own_select on public.%1$I', t);
    execute format('create policy %1$s_own_select on public.%1$I for select to authenticated using (user_id = auth.uid())', t);
    execute format('drop policy if exists %1$s_own_insert on public.%1$I', t);
    execute format('create policy %1$s_own_insert on public.%1$I for insert to authenticated with check (user_id = auth.uid())', t);
    execute format('drop policy if exists %1$s_own_update on public.%1$I', t);
    execute format('create policy %1$s_own_update on public.%1$I for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format('drop policy if exists %1$s_own_delete on public.%1$I', t);
    execute format('create policy %1$s_own_delete on public.%1$I for delete to authenticated using (user_id = auth.uid())', t);
  end loop;
end $$;

-- ---------- templates ----------
insert into public.notification_templates (template_key, language, title, body) values
  ('jamaat_reminder', 'bn', 'আসসালামু আলাইকুম 🕌 {{prayer}}-এর জামাত {{minutes}} মিনিট পর',
   'আমি আল-আহসান নামাজ পোর্টাল থেকে বলছি। {{location}}-এ {{prayer}}-এর জামাত {{time}}-এ। অজু করে প্রস্তুতি নিন। নামাজে যাচ্ছেন?'),
  ('jamaat_reminder', 'en', 'Assalamu alaikum 🕌 {{prayer}} jamaat in {{minutes}} minutes',
   'This is Al Ahsan Namaz Portal. {{prayer}} jamaat at {{location}} is at {{time}}. Make wudu and get ready. Are you going?'),
  ('jamaat_now', 'bn', 'আসসালামু আলাইকুম 🕌 {{prayer}}-এর জামাত শুরু হচ্ছে',
   'আমি আল-আহসান নামাজ পোর্টাল থেকে বলছি। {{location}}-এ এখন {{prayer}}-এর জামাতের সময় ({{time}})। আল্লাহ কবুল করুন।'),
  ('jamaat_now', 'en', 'Assalamu alaikum 🕌 {{prayer}} jamaat is starting',
   'This is Al Ahsan Namaz Portal. {{prayer}} jamaat at {{location}} is starting now ({{time}}). May Allah accept it.')
on conflict (template_key, language) do nothing;

insert into public.email_templates (template_key, language, subject, html_body, text_body)
select n.template_key, n.language, n.title,
  '<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:auto;padding:24px;border:1px solid #e5e7eb;border-radius:12px">'
  || '<h2 style="color:#4A90E2;margin:0 0 12px">' || n.title || '</h2><p style="font-size:16px;color:#333">' || n.body || '</p>'
  || '<p style="margin:20px 0">'
  || '<a href="{{going_url}}" style="display:inline-block;background:#16a34a;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none;margin:4px">'
  || case when n.language = 'en' then '✅ Going to pray' else '✅ নামাজে যাচ্ছি' end || '</a>'
  || '<a href="{{later_url}}" style="display:inline-block;background:#f3f4f6;color:#111;padding:10px 16px;border-radius:8px;text-decoration:none;margin:4px">'
  || case when n.language = 'en' then '⏰ I''ll pray later' else '⏰ পরে পড়ব' end || '</a></p>'
  || '<p style="font-size:12px;color:#6b7280;margin-top:24px">আল আহসান নামাজ পোর্টাল · Al Ahsan Namaz Portal<br>'
  || '<a href="{{manage_url}}">নোটিফিকেশন সেটিংস / Notification settings</a></p></div>',
  n.body || E'\n\n{{going_url}}\n\n{{manage_url}}'
from public.notification_templates n
where n.template_key in ('jamaat_reminder', 'jamaat_now')
on conflict (template_key, language) do nothing;
