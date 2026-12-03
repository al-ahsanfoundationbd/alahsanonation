// Browser binding of the shared prayer core (same code the Edge Functions use).
import * as adhan from "adhan";
import * as core from "../../../supabase/functions/_shared/prayerCore.js";

export const {
  PRAYERS, ALL_TIMES, DEFAULT_SETTINGS, PRAYER_LABELS, zonedParts, zonedDateString, zonedTimeToInstant,
  addDays, hijriDate, formatClock, distanceToKaaba, renderTemplate, planReminders, applyOverrides,
} = core;

export const buildParams = (settings) => core.buildParams(adhan, settings);
export const computeDay = (opts) => core.computeDay(adhan, opts);
export const computeMonth = (opts) => core.computeMonth(adhan, opts);
export const nextPrayer = (opts, now) => core.nextPrayer(adhan, opts, now);
export const currentPrayer = (opts, now) => core.currentPrayer(adhan, opts, now);
export const qiblaDirection = (lat, lng) => core.qiblaDirection(adhan, lat, lng);
