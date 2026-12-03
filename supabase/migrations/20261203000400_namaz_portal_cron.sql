-- =====================================================================
-- Al Ahsan Namaz Portal — Supabase Cron schedules
-- The jobs call Edge Functions with a shared secret stored in Supabase Vault.
-- Before they can succeed, create two Vault secrets (SQL editor):
--   select vault.create_secret('https://<project-ref>.supabase.co', 'namaz_project_url');
--   select vault.create_secret('<long random value, same as CRON_SECRET function secret>', 'namaz_cron_secret');
-- Safe to run when pg_cron / pg_net are unavailable (local dev): it is skipped.
-- =====================================================================
do $outer$
begin
  begin
    create extension if not exists pg_cron;
    create extension if not exists pg_net;
  exception when others then
    raise notice 'pg_cron/pg_net not available, skipping cron setup: %', sqlerrm;
    return;
  end;

  perform cron.unschedule(jobname) from cron.job where jobname in ('namaz-scheduler', 'namaz-dispatcher', 'namaz-cleanup');

  -- Plan upcoming reminders (timezone aware) every 10 minutes
  perform cron.schedule('namaz-scheduler', '*/10 * * * *', $job$
    select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name = 'namaz_project_url') || '/functions/v1/notification-scheduler',
      headers := jsonb_build_object('Content-Type', 'application/json',
        'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'namaz_cron_secret')),
      body := '{}'::jsonb, timeout_milliseconds := 55000);
  $job$);

  -- Deliver due jobs every minute
  perform cron.schedule('namaz-dispatcher', '* * * * *', $job$
    select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name = 'namaz_project_url') || '/functions/v1/notification-dispatcher',
      headers := jsonb_build_object('Content-Type', 'application/json',
        'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'namaz_cron_secret')),
      body := '{}'::jsonb, timeout_milliseconds := 55000);
  $job$);

  -- Housekeeping: drop old logs/jobs (keeps 90 days)
  perform cron.schedule('namaz-cleanup', '30 3 * * *', $job$
    delete from public.notification_logs where created_at < now() - interval '90 days';
    delete from public.notification_jobs where status in ('sent','skipped','cancelled') and scheduled_at < now() - interval '30 days';
    delete from public.system_health_logs where created_at < now() - interval '30 days';
  $job$);
end
$outer$;
