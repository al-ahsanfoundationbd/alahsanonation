import { PRAYER_LABELS, formatClock, hijriDate, zonedDateString } from "./prayer";
import { localNumber, langMeta } from "../i18n";

export const prayerLabel = (key, lang) => (PRAYER_LABELS[lang] || PRAYER_LABELS.bn)[key] || key;
export const clock = (d, tz, lang) => (d ? formatClock(d, tz, langMeta(lang).locale) : "—");

export function longDate(dateStr, lang) {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Intl.DateTimeFormat(langMeta(lang).locale, { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" })
    .format(new Date(Date.UTC(y, m - 1, d, 12)));
}

export function hijriLabel(dateStr, offset, lang) {
  const h = hijriDate(dateStr, offset, lang === "ar" ? "ar" : lang === "en" ? "en" : "bn");
  return `${localNumber(h.day, lang)} ${h.monthName}, ${localNumber(h.year, lang)}`;
}

export function countdown(ms, lang) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const parts = [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60];
  return parts.map((n) => localNumber(n, lang, { minimumIntegerDigits: 2 })).join(" : ");
}

export const todayIn = (tz) => zonedDateString(new Date(), tz);
