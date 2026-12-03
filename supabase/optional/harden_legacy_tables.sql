-- =====================================================================
-- OPTIONAL: lock down the legacy donation tables (site_settings, donations, expenses)
--
-- Today these tables carry "Allow all" policies, so anyone holding the public
-- anon key can read, change or delete donor names, phone numbers and TrxIDs.
--
-- RUN THIS ONLY AFTER confirming that Vercel has SUPABASE_SERVICE_ROLE_KEY set
-- (the /api function then bypasses RLS and keeps working). If the API is still
-- running with the anon key, donations/admin saving will stop working.
-- Not part of migrations on purpose, so it can never run by accident.
-- =====================================================================
drop policy if exists "Allow all for site_settings" on public.site_settings;
drop policy if exists "Allow all for donations" on public.donations;
drop policy if exists "Allow all for expenses" on public.expenses;

-- Public website content stays readable; secrets stored in site_settings are not.
drop policy if exists "Public can view site settings" on public.site_settings;
create policy "Public can view site settings" on public.site_settings
  for select to anon, authenticated
  using (key not in ('email_config', 'admin_auth', 'registered_users'));

-- donations / expenses: no direct client access at all (server API only).
revoke all on public.donations, public.expenses from anon, authenticated;
revoke insert, update, delete on public.site_settings from anon, authenticated;
