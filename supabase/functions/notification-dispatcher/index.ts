// Delivers due notification jobs. Invoked every minute by Supabase Cron.
import { adminClient, corsHeaders, healthLog, isCronAuthorized, json } from "../_shared/server.ts";
import { deliverDueJobs } from "../_shared/delivery.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (!isCronAuthorized(req)) return json({ error: "unauthorized" }, 401);
  const db = adminClient();
  try {
    let total = { processed: 0, sent: 0, failed: 0, skipped: 0, retry: 0 } as Record<string, number>;
    // Drain in batches while there is work, within ~40s.
    const started = Date.now();
    while (Date.now() - started < 40000) {
      const r = await deliverDueJobs(db, { batch: 200 });
      for (const k of Object.keys(r)) total[k] = (total[k] || 0) + (r as any)[k];
      if (r.processed < 200) break;
    }
    if (total.processed) await healthLog(db, "dispatcher", "ok", `processed ${total.processed}`, total);
    return json({ ok: true, ...total });
  } catch (e) {
    await healthLog(db, "dispatcher", "error", String((e as Error).message || e));
    return json({ ok: false, error: String((e as Error).message || e) }, 500);
  }
});
