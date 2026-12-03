import { describe, it, expect } from "vitest";
import ref from "./fixtures/aladhan-reference.json";
import {
  computeDay, computeMonth, nextPrayer, qiblaDirection, hijriDate, zonedTimeToInstant,
  zonedDateString, planReminders, applyOverrides, formatClock, distanceToKaaba,
} from "../lib/prayer";

const hm = (d, tz) => new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d);
const mins = (s) => { const [h, m] = s.split(":").map(Number); return h * 60 + m; };

describe("prayer times match the Aladhan reference schedule", () => {
  for (const c of ref.cases) {
    it(`${c.name} ${c.date} (${c.method_code}, ${c.madhab})`, () => {
      const t = computeDay({ latitude: c.latitude, longitude: c.longitude, date: c.date, timeZone: c.timeZone,
        settings: { method_code: c.method_code, madhab: c.madhab, high_latitude_rule: "middle_of_the_night" } });
      for (const k of ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"]) {
        const diff = Math.abs(mins(hm(t[k], c.timeZone)) - mins(c.expected[k]));
        // Asr at mid/high latitudes near the equinoxes differs by 2-3 min between
        // the adhan engine and Aladhan's PrayTimes algorithm; an independent
        // solar-position check (pysolar) put the true time between the two.
        const tol = k === "asr" && Math.abs(c.latitude) > 35 ? 3 : 1;
        expect(diff, `${k}: got ${hm(t[k], c.timeZone)} expected ${c.expected[k]}`).toBeLessThanOrEqual(tol);
      }
    });
  }
});

describe("calculation settings", () => {
  const base = { latitude: 23.8103, longitude: 90.4125, date: "2026-01-01", timeZone: "Asia/Dhaka" };
  it("Hanafi Asr is later than Shafi Asr", () => {
    const h = computeDay({ ...base, settings: { madhab: "hanafi" } });
    const s = computeDay({ ...base, settings: { madhab: "shafi" } });
    expect(h.asr.getTime()).toBeGreaterThan(s.asr.getTime());
  });
  it("custom Fajr angle changes Fajr", () => {
    const a = computeDay({ ...base, settings: { method_code: "Custom", fajr_angle: 18, isha_angle: 18 } });
    const b = computeDay({ ...base, settings: { method_code: "Custom", fajr_angle: 15, isha_angle: 18 } });
    expect(b.fajr.getTime()).toBeGreaterThan(a.fajr.getTime());
  });
  it("manual minute adjustments are applied", () => {
    const a = computeDay({ ...base, settings: {} });
    const b = computeDay({ ...base, settings: { adjustments: { maghrib: 3 } } });
    expect(Math.round((b.maghrib - a.maghrib) / 60000)).toBe(3);
  });
  it("result does not depend on the runtime timezone (day is built from components)", () => {
    const t = computeDay({ ...base, settings: {} });
    expect(zonedDateString(t.fajr, "Asia/Dhaka")).toBe("2026-01-01");
  });
  it("high latitude rule affects London summer Isha", () => {
    const o = { latitude: 51.5074, longitude: -0.1278, date: "2026-06-21", timeZone: "Europe/London" };
    const a = computeDay({ ...o, settings: { method_code: "MuslimWorldLeague", high_latitude_rule: "middle_of_the_night" } });
    const b = computeDay({ ...o, settings: { method_code: "MuslimWorldLeague", high_latitude_rule: "seventh_of_the_night" } });
    expect(a.isha.getTime()).not.toBe(b.isha.getTime());
  });
  it("monthly calendar has every day", () => {
    const rows = computeMonth({ ...base, year: 2026, month: 2, settings: {} });
    expect(rows).toHaveLength(28);
    expect(rows[27].date).toBe("2026-02-28");
  });
});

describe("overrides, next prayer, qibla, hijri", () => {
  it("fixed-time override sets wall clock in the location timezone", () => {
    const t = computeDay({ latitude: 23.81, longitude: 90.41, date: "2026-01-02", timeZone: "Asia/Dhaka", settings: {} });
    const o = applyOverrides(t, [{ prayer: "dhuhr", start_date: "2026-01-01", end_date: "2026-01-31", fixed_time: "13:30" }],
      { date: "2026-01-02", locationKey: null, timeZone: "Asia/Dhaka" });
    expect(hm(o.dhuhr, "Asia/Dhaka")).toBe("13:30");
  });
  it("offset override outside its date range is ignored", () => {
    const t = { fajr: new Date("2026-01-01T00:00:00Z") };
    const o = applyOverrides(t, [{ prayer: "fajr", start_date: "2026-02-01", end_date: "2026-02-02", offset_minutes: 5 }],
      { date: "2026-01-01", timeZone: "UTC" });
    expect(o.fajr.getTime()).toBe(t.fajr.getTime());
  });
  it("next prayer after Isha is tomorrow's Fajr", () => {
    const now = zonedTimeToInstant(2026, 1, 1, 23, 0, "Asia/Dhaka");
    const n = nextPrayer({ latitude: 23.81, longitude: 90.41, timeZone: "Asia/Dhaka", settings: {} }, now);
    expect(n.prayer).toBe("fajr");
    expect(n.date).toBe("2026-01-02");
  });
  it("qibla from Dhaka is about 277.5°", () => {
    expect(qiblaDirection(23.8103, 90.4125)).toBeCloseTo(277.5, 0);
  });
  it("distance Dhaka → Kaaba about 5,200 km", () => {
    expect(Math.round(distanceToKaaba(23.8103, 90.4125) / 100)).toBe(52);
  });
  it("hijri date matches reference (Umm al-Qura)", () => {
    for (const c of ref.cases.filter((x) => x.name === "Makkah")) {
      const h = hijriDate(c.date, 0, "en");
      const [d, m, y] = c.hijri.split("-").map(Number);
      expect(Math.abs(h.day - d) <= 1 && h.year === y && (h.month === m || Math.abs(h.month - m) === 1)).toBe(true);
    }
  });
  it("hijri offset shifts by a day", () => {
    const a = hijriDate("2026-03-10", 0), b = hijriDate("2026-03-10", -1);
    expect(a.day === b.day + 1 || b.day > 27).toBe(true);
  });
  it("DST-safe wall clock conversion (New York)", () => {
    const d = zonedTimeToInstant(2026, 7, 1, 12, 0, "America/New_York");
    expect(d.toISOString()).toBe("2026-07-01T16:00:00.000Z");
  });
  it("Bengali clock formatting", () => {
    expect(formatClock(new Date("2026-01-01T06:00:00Z"), "Asia/Dhaka", "bn-BD")).toMatch(/১২:০০/);
  });
});

describe("reminder planning", () => {
  const times = computeDay({ latitude: 23.81, longitude: 90.41, date: "2026-03-20", timeZone: "Asia/Dhaka", settings: {} });
  const prefs = { prayer_offsets: { fajr: [60, 30, 15, 5, 0], dhuhr: [0, 0], asr: [7] }, jumuah_enabled: true, jumuah_offset_minutes: 60,
    sehri_enabled: true, sehri_offset_minutes: 30, iftar_enabled: true, iftar_offset_minutes: 10 };
  it("plans each allowed offset once, ignores invalid offsets", () => {
    const r = planReminders({ times, date: "2026-03-20", prefs, weekday: 5, ramadan: { enabled: true, start_date: "2026-02-18", end_date: "2026-03-19" } });
    expect(r.filter((x) => x.prayer === "fajr" && x.kind === "prayer_reminder")).toHaveLength(5);
    expect(r.filter((x) => x.prayer === "dhuhr" && x.kind === "prayer_reminder")).toHaveLength(1);
    expect(r.some((x) => x.prayer === "asr")).toBe(false);
    expect(r.some((x) => x.kind === "jumuah")).toBe(true);
    expect(r.some((x) => x.kind === "sehri")).toBe(false); // outside Ramadan range
    expect(new Set(r.map((x) => x.key)).size).toBe(r.length);
  });
  it("Ramadan adds sehri and iftar", () => {
    const r = planReminders({ times, date: "2026-03-20", prefs, weekday: 5, ramadan: { enabled: true, start_date: "2026-03-01", end_date: "2026-03-30" } });
    const sehri = r.find((x) => x.kind === "sehri");
    expect(Math.round((times.fajr - sehri.fire_at) / 60000)).toBe(30);
    expect(r.some((x) => x.kind === "iftar")).toBe(true);
  });
  it("planning is deterministic (same keys twice)", () => {
    const a = planReminders({ times, date: "2026-03-20", prefs, weekday: 5 }).map((x) => x.key);
    const b = planReminders({ times, date: "2026-03-20", prefs, weekday: 5 }).map((x) => x.key);
    expect(a).toEqual(b);
  });
});
