// =====================================================================
// Al Ahsan Namaz Portal — jamaat (congregation) reminders core.
// Pure JavaScript shared by the React app, the Edge Functions and the tests.
// A jamaat time is either a wall-clock time ("13:30") or minutes after the
// waqt begins ("+10"). The user's own time wins over their mosque's time.
// =====================================================================
import { PRAYERS, zonedTimeToInstant } from "./prayerCore.js";

export const JAMAAT_KEYS = [...PRAYERS, "jumuah"];
export const JAMAAT_RESPONSES = ["going", "later", "prayed", "preparing"];
export const JAMAAT_LEADS = [15, 30, 45, 60];
export const JAMAAT_REPEATS = [5, 10];
/** Tracker status written for each response (null = tracker untouched). */
export const RESPONSE_TRACKER_STATUS = { going: "jamaat", prayed: "on_time", later: null, preparing: null };
/** Longest stretch of "from the start of the waqt" reminders before a jamaat. */
export const MAX_WAQT_WINDOW_MINUTES = 120;

const SPEC_RE = /^(?:([01]?\d|2[0-3]):([0-5]\d)|\+(\d{1,3}))$/;

/** Is this a valid jamaat time spec ("HH:MM" or "+N")? Empty counts as "not set". */
export function isValidJamaatSpec(spec) {
  return SPEC_RE.test(String(spec ?? "").trim());
}

/** Instant of a jamaat spec on `date` in `timeZone`, or null when unset/invalid. */
export function resolveJamaatSpec(spec, { date, waqt, timeZone }) {
  const m = SPEC_RE.exec(String(spec ?? "").trim());
  if (!m) return null;
  if (m[3] !== undefined) return waqt ? new Date(waqt.getTime() + Number(m[3]) * 60000) : null;
  const [y, mo, d] = date.split("-").map(Number);
  return zonedTimeToInstant(y, mo, d, Number(m[1]), Number(m[2]), timeZone);
}

/** The spec in force for one prayer: user's custom time, else the mosque's. */
export function effectiveSpec(prayer, { custom = {}, mosque = null } = {}) {
  const own = custom?.[prayer];
  if (isValidJamaatSpec(own)) return String(own).trim();
  const m = mosque?.jamaat_times?.[prayer];
  return isValidJamaatSpec(m) ? String(m).trim() : null;
}

/**
 * Jamaat instants for one calendar day.
 * @returns {Record<string, Date>} prayer -> instant (prayers without a time are absent)
 */
export function jamaatTimesForDay({ times, date, timeZone, weekday, custom = {}, mosque = null }) {
  const out = {};
  for (const p of PRAYERS) {
    let spec = effectiveSpec(p, { custom, mosque });
    if (p === "dhuhr" && weekday === 5) spec = effectiveSpec("jumuah", { custom, mosque }) || spec;
    const at = resolveJamaatSpec(spec, { date, waqt: times[p], timeZone });
    if (at) out[p] = at;
  }
  return out;
}

/** Minutes before jamaat at which reminders fire: lead, lead-repeat, ..., 0. */
export function reminderOffsets(lead = 30, repeat = 5) {
  const l = JAMAAT_LEADS.includes(Number(lead)) ? Number(lead) : 30;
  const r = JAMAAT_REPEATS.includes(Number(repeat)) ? Number(repeat) : 5;
  const out = [];
  for (let m = l; m >= 0; m -= r) out.push(m);
  if (out[out.length - 1] !== 0) out.push(0);
  return out;
}

/**
 * Minutes before jamaat at which reminders fire when they start with the waqt:
 * the first one right at the waqt (the adhan), then every `repeat` minutes,
 * and a last one when the jamaat starts. Example: waqt 13:07, jamaat 13:30,
 * repeat 5 -> [23, 18, 13, 8, 3, 0].
 * @param {Date|null} waqt @param {Date} jamaatAt @param {number} repeat
 */
export function waqtReminderOffsets(waqt, jamaatAt, repeat = 5, maxWindow = MAX_WAQT_WINDOW_MINUTES) {
  const r = JAMAAT_REPEATS.includes(Number(repeat)) ? Number(repeat) : 5;
  if (!waqt || !jamaatAt) return [0];
  let span = Math.floor((jamaatAt.getTime() - waqt.getTime()) / 60000);
  if (span <= 0) return [0];
  span = Math.min(span, Number(maxWindow) > 0 ? Number(maxWindow) : MAX_WAQT_WINDOW_MINUTES);
  const out = [];
  for (let m = span; m > 0; m -= r) out.push(m);
  out.push(0);
  return out;
}

/**
 * The mosque as it stands on one date: the admin's date-wise jamaat calendar
 * (rows of { mosque_id, jamaat_date, jamaat_times }) wins over its usual times.
 */
export function mosqueForDate(mosque, calendar = [], date) {
  if (!mosque) return null;
  const row = (calendar || []).find((c) => c.mosque_id === mosque.id && String(c.jamaat_date).slice(0, 10) === date);
  if (!row) return mosque;
  const day = Object.fromEntries(Object.entries(row.jamaat_times || {}).filter(([, v]) => isValidJamaatSpec(v)).map(([k, v]) => [k, String(v).trim()]));
  return { ...mosque, jamaat_times: { ...(mosque.jamaat_times || {}), ...day }, calendar_note: row.note || null };
}

/** The user's mosque, else the admin's default mosque. */
export function pickMosque(jamaat, mosques = []) {
  return (mosques || []).find((m) => m.id === jamaat?.mosque_id) || (mosques || []).find((m) => m.is_default) || null;
}

/** The exact string a response link signs. */
export const jamaatTokenMessage = ({ u, d, p, e }) => `jamaat.v1.${u}.${d}.${p}.${e}`;

const b64url = (buf) => {
  let s = "";
  for (const b of new Uint8Array(buf)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

/** HMAC-SHA256 signature (base64url) of a response token, using Web Crypto. */
export async function signJamaatToken(fields, secret) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64url(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(jamaatTokenMessage(fields))));
}

/** Constant-time check of a token's signature and expiry. */
export async function verifyJamaatToken(fields, secret, now = new Date()) {
  if (!fields?.u || !fields?.d || !PRAYERS.includes(fields.p) || !fields.s || !secret) return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fields.d)) return false;
  if (!(Number(fields.e) * 1000 > now.getTime())) return false;
  const want = await signJamaatToken(fields, secret);
  if (want.length !== String(fields.s).length) return false;
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ String(fields.s).charCodeAt(i);
  return diff === 0;
}

/**
 * The admin's rule for jamaat reminders (platform setting `jamaat_reminders`).
 * With `admin_controlled` (the default) every user gets the same rule and only
 * gives permission; otherwise users may change start/repeat themselves.
 */
export const JAMAAT_POLICY_DEFAULT = Object.freeze({ admin_controlled: true, start_from_waqt: true, repeat_minutes: 5, max_window_minutes: MAX_WAQT_WINDOW_MINUTES });
export function jamaatPolicy(value) {
  const v = value && typeof value === "object" ? value : {};
  const repeat = JAMAAT_REPEATS.includes(Number(v.repeat_minutes)) ? Number(v.repeat_minutes) : JAMAAT_POLICY_DEFAULT.repeat_minutes;
  const win = Number(v.max_window_minutes);
  return {
    admin_controlled: v.admin_controlled !== false,
    start_from_waqt: v.start_from_waqt !== false,
    repeat_minutes: repeat,
    max_window_minutes: Number.isFinite(win) && win >= 15 && win <= 240 ? Math.round(win) : JAMAAT_POLICY_DEFAULT.max_window_minutes,
  };
}

/** A user's jamaat preferences with the admin's rule applied. */
export function effectiveJamaatPrefs(jp, policyValue) {
  if (!jp) return jp;
  const p = jamaatPolicy(policyValue);
  const base = { ...jp, max_window_minutes: p.max_window_minutes };
  if (!p.admin_controlled) return base;
  // Jamaat times then come only from the mosque and the admin's calendar.
  return { ...base, start_from_waqt: p.start_from_waqt, repeat_minutes: p.repeat_minutes, custom_times: {} };
}
