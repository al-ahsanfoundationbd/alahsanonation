import { describe, expect, it } from "vitest";
import * as adhan from "adhan";
import {
  effectiveSpec, isValidJamaatSpec, jamaatTimesForDay, reminderOffsets, resolveJamaatSpec, signJamaatToken, verifyJamaatToken,
} from "../../../supabase/functions/_shared/jamaatCore.js";
import { planJamaatJobsForUser, renderJob, skipReason } from "../../../supabase/functions/_shared/notifyCore.js";
import { computeDay } from "../../../supabase/functions/_shared/prayerCore.js";

const TZ = "Asia/Dhaka";
const DHAKA = { latitude: 23.8103, longitude: 90.4125, timezone: TZ, label: "ঢাকা" };
const prefs = { push_enabled: true, push_consent_at: "2026-01-01", email_enabled: true, email_consent_at: "2026-01-01", in_app_enabled: true, language: "bn" };
const user = { id: "u1", emailVerified: true, hasPush: true };

describe("jamaat time specs", () => {
  it("accepts HH:MM and +N only", () => {
    expect(isValidJamaatSpec("13:30")).toBe(true);
    expect(isValidJamaatSpec("+10")).toBe(true);
    expect(isValidJamaatSpec("25:00")).toBe(false);
    expect(isValidJamaatSpec("1:30pm")).toBe(false);
    expect(isValidJamaatSpec("")).toBe(false);
  });
  it("resolves wall clock in the timezone and offsets after the waqt", () => {
    const at = resolveJamaatSpec("13:30", { date: "2026-12-03", timeZone: TZ });
    expect(at.toISOString()).toBe("2026-12-03T07:30:00.000Z");
    const waqt = new Date("2026-12-03T11:15:00Z");
    expect(resolveJamaatSpec("+10", { date: "2026-12-03", waqt, timeZone: TZ }).toISOString()).toBe("2026-12-03T11:25:00.000Z");
  });
  it("user's own time wins over the mosque's", () => {
    const mosque = { jamaat_times: { dhuhr: "13:15", asr: "16:00" } };
    expect(effectiveSpec("dhuhr", { custom: { dhuhr: "13:30" }, mosque })).toBe("13:30");
    expect(effectiveSpec("asr", { custom: {}, mosque })).toBe("16:00");
    expect(effectiveSpec("isha", { custom: {}, mosque })).toBe(null);
  });
  it("uses the jumuah time for dhuhr on Friday", () => {
    const times = computeDay(adhan, { ...DHAKA, date: "2026-12-04", timeZone: TZ });
    const jt = jamaatTimesForDay({ times, date: "2026-12-04", timeZone: TZ, weekday: 5, mosque: { jamaat_times: { dhuhr: "13:15", jumuah: "13:45" } } });
    expect(jt.dhuhr.toISOString()).toBe("2026-12-04T07:45:00.000Z");
  });
  it("plans reminders every N minutes until the jamaat", () => {
    expect(reminderOffsets(30, 5)).toEqual([30, 25, 20, 15, 10, 5, 0]);
    expect(reminderOffsets(60, 10)).toEqual([60, 50, 40, 30, 20, 10, 0]);
    expect(reminderOffsets(45, 10)).toEqual([45, 35, 25, 15, 5, 0]);
  });
});

describe("planJamaatJobsForUser", () => {
  const jamaat = { enabled: true, lead_minutes: 30, repeat_minutes: 5, custom_times: { dhuhr: "13:30" } };
  const now = new Date("2026-12-03T05:00:00Z"); // 11:00 in Dhaka (Thursday)
  const rows = planJamaatJobsForUser(adhan, { user, prefs, jamaat, location: DHAKA, settings: {}, now, lookaheadHours: 6 });

  it("repeats push and sends email / in-app once", () => {
    const push = rows.filter((r) => r.channel === "push");
    expect(push.map((r) => r.payload.minutes)).toEqual([30, 25, 20, 15, 10, 5, 0]);
    expect(rows.filter((r) => r.channel === "email").map((r) => r.payload.minutes)).toEqual([30]);
    expect(rows.filter((r) => r.channel === "in_app").map((r) => r.payload.minutes)).toEqual([30]);
    expect(push[0].scheduled_at).toBe("2026-12-03T07:00:00.000Z");
    expect(push.at(-1).template_key).toBe("jamaat_now");
    expect(new Set(rows.map((r) => r.idempotency_key)).size).toBe(rows.length);
  });
  it("plans nothing when turned off", () => {
    expect(planJamaatJobsForUser(adhan, { user, prefs, jamaat: { ...jamaat, enabled: false }, location: DHAKA, settings: {}, now })).toEqual([]);
  });
  it("skips a reminder once the user answered", () => {
    const job = rows[0];
    const ctx = { prefs, emailVerified: true, now: new Date(job.scheduled_at) };
    expect(skipReason(job, { ...ctx, jamaat: { enabled: true } })).toBe(null);
    expect(skipReason(job, { ...ctx, jamaat: { enabled: true }, jamaatAnswered: true })).toBe("user already answered");
    expect(skipReason(job, { ...ctx, jamaat: { enabled: false } })).toBe("jamaat reminders turned off");
  });
  it("renders the greeting and the answer links", () => {
    const templates = [{ template_key: "jamaat_reminder", language: "bn", title: "আসসালামু আলাইকুম {{prayer}}", body: "{{location}} {{time}}" }];
    const emailTemplates = [{ template_key: "jamaat_reminder", language: "bn", subject: "s", html_body: '<a href="{{going_url}}">go</a>' }];
    const job = rows.find((r) => r.channel === "email");
    const out = renderJob(job, { templates, emailTemplates, extraVars: { going_url: "https://x/namaz/respond?a=1&r=going", respond_url: "/namaz/respond?a=1", _token: { u: "u1" } } });
    expect(out.title).toBe("আসসালামু আলাইকুম যোহর");
    expect(out.html).toContain("https://x/namaz/respond?a=1&r=going");
    expect(out.link).toBe("/namaz/respond?a=1");
    expect(out.token).toEqual({ u: "u1" });
  });
});

describe("answer tokens", () => {
  const fields = { u: "u1", d: "2026-12-03", p: "dhuhr", e: String(Math.floor(Date.now() / 1000) + 3600) };
  it("verifies a signed token and rejects tampering or expiry", async () => {
    const s = await signJamaatToken(fields, "secret-secret-secret");
    expect(await verifyJamaatToken({ ...fields, s }, "secret-secret-secret")).toBe(true);
    expect(await verifyJamaatToken({ ...fields, p: "asr", s }, "secret-secret-secret")).toBe(false);
    expect(await verifyJamaatToken({ ...fields, s }, "other-secret-value!!")).toBe(false);
    expect(await verifyJamaatToken({ ...fields, s }, "secret-secret-secret", new Date(Number(fields.e) * 1000 + 1000))).toBe(false);
  });
});
