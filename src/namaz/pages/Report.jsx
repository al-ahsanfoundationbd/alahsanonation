import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useNamaz } from "../context/NamazContext";
import { Button, Card, Notice, SectionTitle } from "../components/ui";
import { PRAYERS, addDays, zonedDateString } from "../lib/prayer";
import { longDate, prayerLabel, todayIn } from "../lib/format";
import { localNumber, langMeta } from "../i18n";

const PRAYED = ["on_time", "jamaat", "late"];
const COLORS = { on_time: "bg-green-500", jamaat: "bg-emerald-700", late: "bg-amber-500", qada: "bg-blue-500", missed: "bg-red-500" };

const weekday = (d) => { const [y, m, dd] = d.split("-").map(Number); return new Date(Date.UTC(y, m - 1, dd)).getUTCDay(); };
/** Weeks run Saturday to Friday, as in Bangladesh. */
const weekStart = (d) => addDays(d, -((weekday(d) + 1) % 7));
const monthStart = (d) => `${d.slice(0, 7)}-01`;
const monthEnd = (d) => { const [y, m] = d.split("-").map(Number); return addDays(`${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, "0")}-01`, -1); };
const daysBetween = (a, b) => { const out = []; for (let d = a; d <= b; d = addDays(d, 1)) out.push(d); return out; };

function range(mode, anchor) {
  if (mode === "week") { const s = weekStart(anchor); return [s, addDays(s, 6)]; }
  if (mode === "year") return [`${anchor.slice(0, 4)}-01-01`, `${anchor.slice(0, 4)}-12-31`];
  return [monthStart(anchor), monthEnd(anchor)];
}
const PAGE = 1000;

/** How attentive the person was, in gentle words. */
function level(pct, L) {
  if (pct >= 90) return { tone: "green", text: L("আলহামদুলিল্লাহ! নামাজে আপনি খুবই যত্নশীল। এভাবেই চালিয়ে যান।", "Alhamdulillah! You are very attentive to your prayers. Keep it up.") };
  if (pct >= 70) return { tone: "blue", text: L("ভালো চলছে। যে ওয়াক্তগুলো ছুটে যাচ্ছে, সেগুলোর দিকে একটু বেশি মনোযোগ দিন।", "Going well. Give a little more attention to the prayers you miss.") };
  if (pct >= 40) return { tone: "gold", text: L("কিছুটা উদাসীনতা দেখা যাচ্ছে। জামাতের রিমাইন্ডার চালু রাখুন, ইনশাআল্লাহ সহজ হবে।", "Some carelessness is showing. Keep jamaat reminders on; it will get easier, insha'Allah.") };
  return { tone: "red", text: L("নামাজে অনেক উদাসীনতা হচ্ছে। আজ থেকেই এক ওয়াক্ত করে শুরু করুন — আল্লাহ সহজ করুন।", "Many prayers are being missed. Start again today, one prayer at a time — may Allah make it easy.") };
}

const Report = () => {
  const { lang, user, supabase, timeZone } = useNamaz();
  const L = (bn, en) => (lang === "en" ? en : bn);
  const today = todayIn(timeZone);
  const [mode, setMode] = useState("week");
  const [anchor, setAnchor] = useState(today);
  const [rows, setRows] = useState([]);
  const [from, to] = range(mode, anchor);
  const [pFrom] = range(mode, addDays(from, -1));

  // Days before the account existed don't count as missed.
  const joined = user?.created_at ? zonedDateString(new Date(user.created_at), timeZone) : "0000-01-01";

  const load = useCallback(async () => {
    if (!supabase || !user) return;
    // A year is up to ~3,650 rows with the previous year, so read it in pages.
    const all = [];
    for (let i = 0; ; i += PAGE) {
      const { data, error } = await supabase.from("prayer_tracking").select("prayer_date,prayer,status")
        .eq("user_id", user.id).gte("prayer_date", pFrom).lte("prayer_date", to)
        .order("prayer_date").range(i, i + PAGE - 1);
      if (error || !data) break;
      all.push(...data);
      if (data.length < PAGE) break;
    }
    setRows(all);
  }, [supabase, user, pFrom, to]);
  useEffect(() => { load(); }, [load]);

  const byKey = useMemo(() => Object.fromEntries(rows.map((r) => [`${r.prayer_date}:${r.prayer}`, r.status])), [rows]);

  const stats = (a, b) => {
    const tracked = new Set(rows.map((r) => r.prayer_date));
    const days = daysBetween(a, b).filter((d) => d <= today && (d >= joined || tracked.has(d)));
    const c = { total: days.length * 5, on_time: 0, jamaat: 0, late: 0, qada: 0, missed: 0, unmarked: 0 };
    const per = Object.fromEntries(PRAYERS.map((p) => [p, { prayed: 0, missed: 0 }]));
    for (const d of days) for (const p of PRAYERS) {
      const s = byKey[`${d}:${p}`];
      if (!s) { c.unmarked++; per[p].missed++; continue; }
      c[s]++;
      if (PRAYED.includes(s)) per[p].prayed++; else per[p].missed++;
    }
    const prayed = c.on_time + c.jamaat + c.late;
    return { days, c, per, prayed, pct: c.total ? Math.round((prayed / c.total) * 100) : 0 };
  };
  const cur = stats(from, to);
  const prev = stats(pFrom, addDays(from, -1));

  if (!user) return <Notice tone="blue" action={<Link className="rounded-lg bg-primary px-3 py-1.5 text-sm text-white" to="/namaz/login">{L("লগইন", "Sign in")}</Link>}>{L("রিপোর্ট দেখতে লগইন করুন।", "Sign in to see your report.")}</Notice>;

  const n = (v) => localNumber(v, lang);
  const title = mode === "week"
    ? `${longDate(from, lang)} – ${longDate(to, lang)}`
    : mode === "year" ? localNumber(Number(from.slice(0, 4)), lang).replace(/[,٬]/g, "")
    : new Intl.DateTimeFormat(langMeta(lang).locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${from}T12:00:00Z`));
  const shift = (dir) => setAnchor(mode === "week" ? addDays(from, dir * 7) : (dir < 0 ? addDays(from, -1) : addDays(to, 1)));
  const monthName = (m) => new Intl.DateTimeFormat(langMeta(lang).locale, { month: "long", timeZone: "UTC" }).format(new Date(`${from.slice(0, 4)}-${m}-15T12:00:00Z`));
  const months = mode === "year" ? Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0"))
    .map((m) => { const a = `${from.slice(0, 4)}-${m}-01`; return { m, a, st: stats(a, monthEnd(a)) }; })
    .filter((x) => x.st.c.total > 0) : [];
  const lv = level(cur.pct, L);
  const diff = cur.pct - prev.pct;
  const worst = PRAYERS.reduce((w, p) => (cur.per[p].missed > (cur.per[w]?.missed ?? -1) ? p : w), PRAYERS[0]);
  const notPrayed = cur.c.missed + cur.c.unmarked;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <div className="inline-flex rounded-xl border border-gray-200 p-1 dark:border-slate-700" role="tablist">
          {[["week", L("সাপ্তাহিক", "Weekly")], ["month", L("মাসিক", "Monthly")], ["year", L("বার্ষিক", "Yearly")]].map(([k, label]) => (
            <button key={k} role="tab" aria-selected={mode === k} type="button" onClick={() => { setMode(k); setAnchor(today); }}
              className={`rounded-lg px-4 py-1.5 text-sm ${mode === k ? "bg-primary text-white" : ""}`}>{label}</button>
          ))}
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => shift(-1)}>‹ {L("আগের", "Previous")}</Button>
          <Button variant="outline" onClick={() => shift(1)} disabled={to >= today}>{L("পরের", "Next")} ›</Button>
          <Button variant="ghost" onClick={() => window.print()}>{L("প্রিন্ট", "Print")}</Button>
        </div>
      </div>

      <Card>
        <SectionTitle>📊 {mode === "week" ? L("সাপ্তাহিক রিপোর্ট", "Weekly report") : mode === "year" ? L("বার্ষিক রিপোর্ট", "Yearly report") : L("মাসিক রিপোর্ট", "Monthly report")}</SectionTitle>
        <p className="-mt-2 mb-4 text-sm text-gray-500 dark:text-slate-400">{title}</p>
        {cur.c.total === 0 ? <Notice tone="blue">{L("এই সময়ের এখনো কোনো দিন আসেনি।", "This period hasn't started yet.")}</Notice> : (
          <>
            <div className="grid gap-3 sm:grid-cols-4">
              <div className="rounded-2xl bg-blue-50 p-4 dark:bg-blue-950/40"><p className="text-sm text-gray-600 dark:text-slate-300">{L("নামাজ পড়েছেন", "Prayers prayed")}</p><p className="text-3xl font-bold text-primary">{n(cur.prayed)}<span className="text-base font-normal text-gray-500">/{n(cur.c.total)}</span></p></div>
              <div className="rounded-2xl bg-red-50 p-4 dark:bg-red-950/30"><p className="text-sm text-gray-600 dark:text-slate-300">{L("পড়েননি / চিহ্ন নেই", "Missed / not marked")}</p><p className="text-3xl font-bold text-red-600">{n(notPrayed)}</p></div>
              <div className="rounded-2xl bg-emerald-50 p-4 dark:bg-emerald-950/30"><p className="text-sm text-gray-600 dark:text-slate-300">{L("জামাতে", "In jamaat")}</p><p className="text-3xl font-bold text-emerald-700">{n(cur.c.jamaat)}</p></div>
              <div className="rounded-2xl bg-amber-50 p-4 dark:bg-amber-950/30"><p className="text-sm text-gray-600 dark:text-slate-300">{L("নিয়মিততা", "Consistency")}</p><p className="text-3xl font-bold text-[#C9A227]">{n(cur.pct)}%</p>
                {prev.c.total > 0 && <p className={`text-xs ${diff >= 0 ? "text-green-700" : "text-red-600"}`}>{diff >= 0 ? "▲" : "▼"} {n(Math.abs(diff))}% {L("আগের তুলনায়", "vs previous")}</p>}</div>
            </div>
            <div className="mt-4"><Notice tone={lv.tone}>{lv.text}{cur.per[worst].missed > 0 && <> {L(`সবচেয়ে বেশি ছুটেছে ${prayerLabel(worst, lang)}।`, `Most missed: ${prayerLabel(worst, lang)}.`)}</>}</Notice></div>
          </>
        )}
      </Card>

      {cur.c.total > 0 && (
        <>
          <Card>
            <SectionTitle>{L("ওয়াক্ত অনুযায়ী", "By prayer")}</SectionTitle>
            <ul className="space-y-3">
              {PRAYERS.map((p) => {
                const total = cur.days.length;
                const pct = total ? Math.round((cur.per[p].prayed / total) * 100) : 0;
                return (
                  <li key={p}>
                    <div className="flex justify-between text-sm"><span className="font-medium">{prayerLabel(p, lang)}</span><span className="text-gray-600 dark:text-slate-300">{n(cur.per[p].prayed)}/{n(total)} · {L("ছুটেছে", "missed")} {n(cur.per[p].missed)}</span></div>
                    <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-gray-100 dark:bg-slate-700"><div className={`h-full rounded-full ${pct >= 70 ? "bg-green-500" : pct >= 40 ? "bg-amber-500" : "bg-red-500"}`} style={{ width: `${pct}%` }} /></div>
                  </li>
                );
              })}
            </ul>
          </Card>

          {mode === "year" ? (
            <Card>
              <SectionTitle>{L("মাসভিত্তিক হিসাব", "Month by month")}</SectionTitle>
              <ul className="space-y-3">
                {months.map(({ m, a, st }) => (
                  <li key={m}>
                    <button type="button" className="w-full text-start" onClick={() => { setMode("month"); setAnchor(a); }}>
                      <div className="flex justify-between text-sm"><span className="font-medium">{monthName(m)}</span><span className="text-gray-600 dark:text-slate-300">{n(st.prayed)}/{n(st.c.total)} · {L("জামাতে", "jamaat")} {n(st.c.jamaat)} · {L("পড়েননি", "missed")} {n(st.c.missed + st.c.unmarked)} · <strong>{n(st.pct)}%</strong></span></div>
                      <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-gray-100 dark:bg-slate-700"><div className={`h-full rounded-full ${st.pct >= 70 ? "bg-green-500" : st.pct >= 40 ? "bg-amber-500" : "bg-red-500"}`} style={{ width: `${st.pct}%` }} /></div>
                    </button>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-gray-500 print:hidden">{L("কোনো মাসে চাপ দিলে সেই মাসের দিনভিত্তিক হিসাব দেখাবে।", "Tap a month to see it day by day.")}</p>
            </Card>
          ) : (
          <Card>
            <SectionTitle>{L("দিনভিত্তিক হিসাব", "Day by day")}</SectionTitle>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-sm">
                <thead><tr className="text-gray-500 dark:text-slate-400"><th className="p-1.5 text-start">{L("তারিখ", "Date")}</th>{PRAYERS.map((p) => <th key={p} className="p-1.5 text-center font-normal">{prayerLabel(p, lang)}</th>)}</tr></thead>
                <tbody>
                  {cur.days.map((d) => (
                    <tr key={d} className="border-t border-gray-100 dark:border-slate-800">
                      <td className="p-1.5">{longDate(d, lang).split(",").slice(0, 2).join(",")}</td>
                      {PRAYERS.map((p) => { const s = byKey[`${d}:${p}`]; return <td key={p} className="p-1.5 text-center"><span title={s || ""} className={`inline-block h-4 w-4 rounded-full ${s ? COLORS[s] : "border border-dashed border-gray-300 dark:border-slate-600"}`} /></td>; })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 flex flex-wrap gap-3 text-xs text-gray-600 dark:text-slate-300">
              {[["on_time", L("সময়মতো", "On time")], ["jamaat", L("জামাতে", "Jamaat")], ["late", L("দেরিতে", "Late")], ["qada", L("কাযা", "Qada")], ["missed", L("ছুটে গেছে", "Missed")]].map(([k, label]) => (
                <span key={k} className="inline-flex items-center gap-1"><span className={`inline-block h-3 w-3 rounded-full ${COLORS[k]}`} />{label}</span>
              ))}
              <span className="inline-flex items-center gap-1"><span className="inline-block h-3 w-3 rounded-full border border-dashed border-gray-400" />{L("চিহ্ন দেওয়া হয়নি", "Not marked")}</span>
            </p>
            <Link to="/namaz/tracker" className="mt-3 inline-block text-sm text-primary hover:underline print:hidden">{L("ট্র্যাকারে চিহ্ন দিন →", "Mark prayers in the tracker →")}</Link>
          </Card>
          )}
        </>
      )}
    </>
  );
};
export default Report;
