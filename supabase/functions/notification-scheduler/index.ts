// Plans reminders for every opted-in user (timezone aware) and queues them.
// Invoked every 10 minutes by Supabase Cron; safe to run repeatedly because
// every job has a deterministic idempotency key.
import * as adhan from "npm:adhan@4.4.3";
import { adminClient, corsHeaders, enqueue, healthLog, isCronAuthorized, json, platformSettings } from "../_shared/server.ts";
import { enabledChannels, planAnnouncementJobs, planUserJobs } from "../_shared/notifyCore.js";
import { jamaatPolicy, pickMosque } from "../_shared/jamaatCore.js";

const PAGE = 500;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (!isCronAuthorized(req)) return json({ error: "unauthorized" }, 401);
  const db = adminClient();
  const now = new Date();
  try {
    const settings = await platformSettings(db);
    const global = settings.notifications_global || {};
    if (global.paused) {
      await healthLog(db, "scheduler", "warning", "skipped: notifications paused globally");
      return json({ ok: true, paused: true });
    }
    const lookahead = Number(settings.scheduler?.lookahead_hours ?? 6);
    const ramadan = settings.ramadan || {};
    const defaultLoc = settings.default_location || null;
    const defaultCalc = settings.default_calculation || {};
    // The admin decides how jamaat reminders run (from the waqt, every N minutes).
    const policy = jamaatPolicy(settings.jamaat_reminders);
    const { data: overrides } = await db.from("prayer_time_overrides").select("*").eq("is_active", true);
    const { data: mosques } = await db.from("mosques").select("id,name,jamaat_times,is_default").eq("is_active", true);
    // Admin's date-wise jamaat calendar around today (covers every timezone).
    const day = (n: number) => new Date(now.getTime() + n * 86400000).toISOString().slice(0, 10);
    const { data: calendar } = await db.from("mosque_jamaat_calendar").select("mosque_id,jamaat_date,jamaat_times,note")
      .gte("jamaat_date", day(-2)).lte("jamaat_date", day(2));

    let planned = 0, inserted = 0, users = 0;
    const allForAnnouncements: any[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data: prefs, error } = await db.from("notification_preferences").select("*")
        .eq("admin_paused", false).or("in_app_enabled.eq.true,email_enabled.eq.true,push_enabled.eq.true")
        .order("user_id").range(from, from + PAGE - 1);
      if (error) throw error;
      if (!prefs?.length) break;
      const ids = prefs.map((p) => p.user_id);
      const [{ data: profiles }, { data: locs }, { data: calc }, { data: subs }, { data: jamaatRows }] = await Promise.all([
        db.from("profiles").select("id,is_active,email").in("id", ids),
        db.from("user_locations").select("*").in("user_id", ids).eq("is_default", true),
        db.from("prayer_settings").select("*").in("user_id", ids),
        db.from("push_subscriptions").select("user_id").in("user_id", ids).eq("is_active", true),
        db.from("jamaat_preferences").select("*").in("user_id", ids).eq("enabled", true),
      ]);
      const rows: any[] = [];
      for (const p of prefs) {
        const profile = profiles?.find((x) => x.id === p.user_id);
        if (!profile || profile.is_active === false) continue;
        const { data: au } = await db.auth.admin.getUserById(p.user_id);
        const user = { id: p.user_id, emailVerified: Boolean(au?.user?.email_confirmed_at), hasPush: Boolean(subs?.some((s) => s.user_id === p.user_id)) };
        allForAnnouncements.push({ ...user, prefs: p });
        const loc = locs?.find((l) => l.user_id === p.user_id) || defaultLoc;
        const cs = { ...defaultCalc, ...(calc?.find((c) => c.user_id === p.user_id) || {}) };
        const channels = enabledChannels(p, global, user);
        const jamaat = jamaatRows?.find((j) => j.user_id === p.user_id) || null;
        // The user's mosque, else the admin's default mosque.
        const mosque = jamaat ? pickMosque(jamaat, mosques || []) : null;
        rows.push(...planUserJobs(adhan, {
          user, prefs: p, jamaat, policy, mosque, calendar: calendar || [], location: loc, settings: cs, overrides: overrides || [],
          global, ramadan, now, lookaheadHours: lookahead, channels,
        }));
        users++;
      }
      planned += rows.length;
      inserted += await enqueue(db, rows);
      if (prefs.length < PAGE) break;
    }

    // Published announcements flagged "notify users" that have not been sent yet.
    const { data: anns } = await db.from("announcements").select("*").eq("is_published", true).eq("notify_users", true)
      .is("notified_at", null).lte("starts_at", now.toISOString());
    for (const a of anns || []) {
      inserted += await enqueue(db, planAnnouncementJobs(a, allForAnnouncements, global, now));
      await db.from("announcements").update({ notified_at: now.toISOString() }).eq("id", a.id);
    }

    await healthLog(db, "scheduler", "ok", `users ${users}, planned ${planned}, new ${inserted}`, { users, planned, inserted, lookahead });
    return json({ ok: true, users, planned, inserted });
  } catch (e) {
    await healthLog(db, "scheduler", "error", String((e as Error).message || e));
    return json({ ok: false, error: String((e as Error).message || e) }, 500);
  }
});
