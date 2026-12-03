-- =====================================================================
-- Al Ahsan Namaz Portal — core schema
-- Additive only: does NOT touch legacy tables (site_settings, donations, expenses).
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Enums ----------
do $$ begin
  create type public.app_role as enum ('super_admin', 'admin', 'user');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.prayer_name as enum ('fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.notification_channel as enum ('email', 'push', 'in_app');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.job_status as enum ('pending', 'processing', 'sent', 'failed', 'retry', 'cancelled', 'skipped');
exception when duplicate_object then null; end $$;

-- ---------- Generic updated_at trigger ----------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------- profiles ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  avatar_url text,
  preferred_language text not null default 'bn' check (preferred_language in ('bn', 'en', 'ar')),
  theme text not null default 'system' check (theme in ('light', 'dark', 'system')),
  timezone text,
  is_active boolean not null default true,
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_profiles_email on public.profiles (lower(email));

-- ---------- user_roles (roles never stored on profiles) ----------
create table if not exists public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  granted_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
create index if not exists idx_user_roles_user on public.user_roles (user_id);
-- At most one super admin (the platform owner).
create unique index if not exists uq_single_super_admin on public.user_roles (role) where role = 'super_admin';

-- Role helpers (SECURITY DEFINER avoids recursive RLS evaluation)
create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create or replace function public.is_super_admin(_user_id uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_role(_user_id, 'super_admin')
$$;

create or replace function public.is_admin(_user_id uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role in ('admin', 'super_admin'))
$$;

-- ---------- prayer_calculation_methods ----------
create table if not exists public.prayer_calculation_methods (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,            -- maps to adhan CalculationMethod key or 'Custom'
  name_en text not null,
  name_bn text not null,
  fajr_angle numeric(5,2),
  isha_angle numeric(5,2),
  isha_interval_minutes integer,
  description text,
  is_active boolean not null default true,
  is_default boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists uq_calc_method_default on public.prayer_calculation_methods (is_default) where is_default;

-- ---------- user_locations ----------
create table if not exists public.user_locations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  label text not null,
  source text not null check (source in ('gps', 'manual')),
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  city text,
  district text,
  division text,
  country text,
  country_code text,
  timezone text not null,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_user_locations_user on public.user_locations (user_id);
create unique index if not exists uq_user_default_location on public.user_locations (user_id) where is_default;

-- ---------- prayer_settings (per user) ----------
create table if not exists public.prayer_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  method_code text not null default 'Karachi',
  fajr_angle numeric(5,2),
  isha_angle numeric(5,2),
  madhab text not null default 'hanafi' check (madhab in ('hanafi', 'shafi')),
  high_latitude_rule text not null default 'middle_of_the_night'
    check (high_latitude_rule in ('middle_of_the_night', 'seventh_of_the_night', 'twilight_angle')),
  adjustments jsonb not null default '{"fajr":0,"sunrise":0,"dhuhr":0,"asr":0,"maghrib":0,"isha":0}'::jsonb,
  hijri_offset_days integer not null default 0 check (hijri_offset_days between -2 and 2),
  timezone_override text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- prayer_times (admin-published official schedules / cache) ----------
create table if not exists public.prayer_times (
  id uuid primary key default gen_random_uuid(),
  location_key text not null,           -- e.g. 'BD-dhaka'
  prayer_date date not null,
  fajr time not null,
  sunrise time not null,
  dhuhr time not null,
  asr time not null,
  maghrib time not null,
  isha time not null,
  timezone text not null,
  method_code text,
  source text not null default 'calculated',  -- calculated | official | imported
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (location_key, prayer_date)
);
create index if not exists idx_prayer_times_date on public.prayer_times (prayer_date);

-- ---------- prayer_time_overrides (admin global / per location) ----------
create table if not exists public.prayer_time_overrides (
  id uuid primary key default gen_random_uuid(),
  location_key text,                    -- null = all locations
  prayer public.prayer_name not null,
  start_date date not null,
  end_date date not null,
  offset_minutes integer,               -- relative shift
  fixed_time time,                      -- or absolute time (e.g. Jumu'ah jamaat)
  note text,
  is_active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date),
  check (offset_minutes is not null or fixed_time is not null)
);
create index if not exists idx_overrides_range on public.prayer_time_overrides (start_date, end_date);

-- ---------- prayer_tracking (one row per user/date/prayer) ----------
create table if not exists public.prayer_tracking (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  prayer_date date not null,
  prayer public.prayer_name not null check (prayer <> 'sunrise'),
  status text not null check (status in ('on_time', 'late', 'qada', 'missed', 'jamaat')),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, prayer_date, prayer)
);
create index if not exists idx_tracking_user_date on public.prayer_tracking (user_id, prayer_date desc);

-- ---------- prayer_history (daily summaries, maintained by trigger) ----------
create table if not exists public.prayer_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  prayer_date date not null,
  prayed_count integer not null default 0,
  missed_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, prayer_date)
);

create or replace function public.refresh_prayer_history()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  _uid uuid := coalesce(new.user_id, old.user_id);
  _d date := coalesce(new.prayer_date, old.prayer_date);
begin
  insert into public.prayer_history (user_id, prayer_date, prayed_count, missed_count)
  select _uid, _d,
         count(*) filter (where status in ('on_time', 'late', 'qada', 'jamaat')),
         count(*) filter (where status = 'missed')
  from public.prayer_tracking where user_id = _uid and prayer_date = _d
  on conflict (user_id, prayer_date) do update
    set prayed_count = excluded.prayed_count, missed_count = excluded.missed_count, updated_at = now();
  return null;
end $$;

drop trigger if exists trg_prayer_history on public.prayer_tracking;
create trigger trg_prayer_history after insert or update or delete on public.prayer_tracking
  for each row execute function public.refresh_prayer_history();

-- ---------- notification_preferences ----------
create table if not exists public.notification_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  email_enabled boolean not null default false,
  push_enabled boolean not null default false,
  in_app_enabled boolean not null default true,
  -- per prayer: list of minute offsets before prayer time (0 = at prayer time)
  prayer_offsets jsonb not null default '{"fajr":[15,0],"dhuhr":[0],"asr":[0],"maghrib":[0],"isha":[0]}'::jsonb,
  jumuah_enabled boolean not null default true,
  jumuah_offset_minutes integer not null default 60,
  sehri_enabled boolean not null default false,
  sehri_offset_minutes integer not null default 30,
  iftar_enabled boolean not null default false,
  iftar_offset_minutes integer not null default 10,
  announcements_enabled boolean not null default true,
  language text not null default 'bn' check (language in ('bn', 'en')),
  quiet_hours jsonb,
  email_consent_at timestamptz,
  push_consent_at timestamptz,
  admin_paused boolean not null default false,   -- super admin can pause a specific user
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- push_subscriptions (multi-device) ----------
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  device_label text,
  is_active boolean not null default true,
  failure_count integer not null default 0,
  last_success_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_push_user on public.push_subscriptions (user_id) where is_active;

-- ---------- templates ----------
create table if not exists public.email_templates (
  id uuid primary key default gen_random_uuid(),
  template_key text not null,
  language text not null check (language in ('bn', 'en')),
  subject text not null,
  html_body text not null,
  text_body text,
  is_active boolean not null default true,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (template_key, language)
);

create table if not exists public.notification_templates (
  id uuid primary key default gen_random_uuid(),
  template_key text not null,
  language text not null check (language in ('bn', 'en')),
  title text not null,
  body text not null,
  is_active boolean not null default true,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (template_key, language)
);

-- ---------- notification_jobs (central queue) ----------
create table if not exists public.notification_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  channel public.notification_channel not null,
  kind text not null,                   -- prayer_reminder | jumuah | sehri | iftar | announcement | test
  template_key text not null,
  payload jsonb not null default '{}'::jsonb,
  scheduled_at timestamptz not null,
  idempotency_key text not null unique, -- duplicate prevention
  status public.job_status not null default 'pending',
  attempts integer not null default 0,
  max_attempts integer not null default 4,
  next_attempt_at timestamptz,
  locked_at timestamptz,
  last_error text,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_jobs_due on public.notification_jobs (status, scheduled_at)
  where status in ('pending', 'retry');
create index if not exists idx_jobs_user on public.notification_jobs (user_id, scheduled_at desc);

-- ---------- notification_logs (every delivery attempt) ----------
create table if not exists public.notification_logs (
  id uuid primary key default gen_random_uuid(),
  job_id uuid references public.notification_jobs(id) on delete set null,
  user_id uuid references auth.users(id) on delete cascade,
  channel public.notification_channel not null,
  status text not null check (status in ('sent', 'failed', 'skipped')),
  attempt integer not null default 1,
  provider text,
  provider_message_id text,
  provider_status integer,
  provider_response jsonb,
  error text,
  created_at timestamptz not null default now()
);
create index if not exists idx_logs_created on public.notification_logs (created_at desc);
create index if not exists idx_logs_user on public.notification_logs (user_id, created_at desc);

-- ---------- in_app_notifications (notification center) ----------
create table if not exists public.in_app_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  job_id uuid references public.notification_jobs(id) on delete set null,
  kind text not null,
  title text not null,
  body text not null,
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_inapp_user on public.in_app_notifications (user_id, created_at desc);
create index if not exists idx_inapp_unread on public.in_app_notifications (user_id) where read_at is null;

-- ---------- platform_settings (key/value, super admin managed) ----------
create table if not exists public.platform_settings (
  key text primary key,
  value jsonb not null,
  is_public boolean not null default false,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

-- ---------- announcements ----------
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title_bn text not null,
  title_en text,
  body_bn text not null,
  body_en text,
  link text,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  is_published boolean not null default false,
  notify_users boolean not null default false,
  notified_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_announcements_live on public.announcements (is_published, starts_at desc);

-- ---------- admin_audit_logs (append-only) ----------
create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  actor_email text,
  action text not null,
  target_table text,
  target_id text,
  details jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_audit_created on public.admin_audit_logs (created_at desc);

-- ---------- system_health_logs ----------
create table if not exists public.system_health_logs (
  id uuid primary key default gen_random_uuid(),
  component text not null,              -- scheduler | dispatcher | email | push | backup
  status text not null check (status in ('ok', 'warning', 'error')),
  message text,
  details jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_health_component on public.system_health_logs (component, created_at desc);

-- ---------- updated_at triggers ----------
do $$
declare t text;
begin
  foreach t in array array['profiles','prayer_calculation_methods','user_locations','prayer_settings','prayer_times',
    'prayer_time_overrides','prayer_tracking','prayer_history','notification_preferences','push_subscriptions',
    'email_templates','notification_templates','notification_jobs','announcements']
  loop
    execute format('drop trigger if exists trg_%1$s_updated on public.%1$I', t);
    execute format('create trigger trg_%1$s_updated before update on public.%1$I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- ---------- New user bootstrap ----------
create or replace function public.handle_new_portal_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (new.id, new.email,
          coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'),
          coalesce(new.raw_user_meta_data->>'avatar_url', new.raw_user_meta_data->>'picture'))
  on conflict (id) do nothing;
  insert into public.user_roles (user_id, role) values (new.id, 'user') on conflict do nothing;
  insert into public.prayer_settings (user_id) values (new.id) on conflict do nothing;
  insert into public.notification_preferences (user_id) values (new.id) on conflict do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created_portal on auth.users;
create trigger on_auth_user_created_portal after insert on auth.users
  for each row execute function public.handle_new_portal_user();

-- Backfill profiles for users who already exist (no data overwritten)
insert into public.profiles (id, email, full_name, avatar_url)
select u.id, u.email, coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name'),
       coalesce(u.raw_user_meta_data->>'avatar_url', u.raw_user_meta_data->>'picture')
from auth.users u on conflict (id) do nothing;
insert into public.user_roles (user_id, role) select id, 'user' from auth.users on conflict do nothing;
insert into public.prayer_settings (user_id) select id from auth.users on conflict do nothing;
insert into public.notification_preferences (user_id) select id from auth.users on conflict do nothing;
