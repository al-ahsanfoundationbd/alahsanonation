import { useMemo, useState } from "react";
import { useNamaz } from "../context/NamazContext";
import { Button, Card, SectionTitle } from "../components/ui";
import { computeMonth, zonedParts } from "../lib/prayer";
import { clock, hijriLabel, prayerLabel, todayIn } from "../lib/format";
import { localNumber, langMeta } from "../i18n";

const COLS = ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"];

const Calendar = () => {
  const { t, lang, prayerOpts, timeZone, settings, activeLocation } = useNamaz();
  const now = zonedParts(new Date(), timeZone);
  const [ym, setYm] = useState({ year: now.year, month: now.month });
  const rows = useMemo(() => computeMonth({ ...prayerOpts, year: ym.year, month: ym.month }), [prayerOpts, ym]);
  const today = todayIn(timeZone);
  const shift = (n) => setYm(({ year, month }) => {
    const m = month + n;
    return { year: year + Math.floor((m - 1) / 12), month: ((m - 1 + 1200) % 12) + 1 };
  });
  const title = new Intl.DateTimeFormat(langMeta(lang).locale, { month: "long", year: "numeric", timeZone: "UTC" })
    .format(new Date(Date.UTC(ym.year, ym.month - 1, 15)));

  return (
    <Card>
      <SectionTitle right={
        <div className="flex gap-2 print:hidden">
          <Button variant="outline" onClick={() => shift(-1)}>{t("prev")}</Button>
          <Button variant="outline" onClick={() => shift(1)}>{t("next")}</Button>
          <Button variant="ghost" onClick={() => window.print()}>{t("print")}</Button>
        </div>
      }>
        {t("monthlyCalendar")} — {title}
      </SectionTitle>
      <p className="mb-3 text-sm text-gray-500 dark:text-slate-400">{activeLocation.label || activeLocation.city} · {timeZone}</p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b border-gray-200 text-start text-gray-600 dark:border-slate-700 dark:text-slate-300">
              <th className="p-2 text-start">{t("date")}</th>
              <th className="p-2 text-start">{t("hijri")}</th>
              {COLS.map((c) => <th key={c} className="p-2 text-start">{prayerLabel(c, lang)}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ date, times }) => (
              <tr key={date} className={`border-b border-gray-100 dark:border-slate-800 ${date === today ? "bg-amber-50 font-semibold dark:bg-amber-500/10" : ""}`}>
                <td className="p-2">{localNumber(Number(date.slice(8)), lang)}</td>
                <td className="p-2 text-gray-500 dark:text-slate-400">{hijriLabel(date, settings.hijri_offset_days, lang)}</td>
                {COLS.map((c) => <td key={c} className="p-2 tabular-nums">{clock(times[c], timeZone, lang)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
};
export default Calendar;
