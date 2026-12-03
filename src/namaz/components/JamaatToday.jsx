/* eslint-disable react/prop-types */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { useNamaz } from "../context/NamazContext";
import { Button, Card, SectionTitle } from "./ui";
import { clock, prayerLabel } from "../lib/format";
import { jamaatTimesForDay } from "../lib/jamaat";

const RESPONSE_LABEL = {
  going: ["✅ যাচ্ছি", "✅ Going"], later: ["⏰ পরে পড়ব", "⏰ Later"], prayed: ["🤲 পড়েছি", "🤲 Prayed"],
};

/** Today's jamaat times with one-tap answers (shown when jamaat reminders are on). */
const JamaatToday = ({ times, today, now }) => {
  const { lang, user, supabase, timeZone } = useNamaz();
  const L = (bn, en) => (lang === "en" ? en : bn);
  const [jp, setJp] = useState(null);
  const [mosque, setMosque] = useState(null);
  const [answers, setAnswers] = useState({});
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    if (!supabase || !user) return;
    const { data: p } = await supabase.from("jamaat_preferences").select("*").eq("user_id", user.id).maybeSingle();
    setJp(p || null);
    if (p?.mosque_id) {
      const { data: m } = await supabase.from("mosques").select("id,name,jamaat_times").eq("id", p.mosque_id).maybeSingle();
      setMosque(m || null);
    } else setMosque(null);
    const { data: r } = await supabase.from("jamaat_responses").select("prayer,response").eq("user_id", user.id).eq("prayer_date", today);
    setAnswers(Object.fromEntries((r || []).map((x) => [x.prayer, x.response])));
  }, [supabase, user, today]);
  useEffect(() => { load(); }, [load]);

  const jt = useMemo(() => {
    if (!jp?.enabled) return {};
    const [y, m, d] = today.split("-").map(Number);
    const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    return jamaatTimesForDay({ times, date: today, timeZone, weekday, custom: jp.custom_times || {}, mosque });
  }, [jp, mosque, times, today, timeZone]);

  if (!user || !jp?.enabled || Object.keys(jt).length === 0) return null;

  const answer = async (prayer, response) => {
    setBusy(`${prayer}:${response}`);
    const { error } = await supabase.functions.invoke("jamaat-respond", { body: { date: today, prayer, response } });
    setBusy("");
    if (error) return toast.error(error.message || L("সমস্যা হয়েছে", "Something went wrong"));
    toast.success(response === "going" ? L("জাযাকাল্লাহু খাইরান! ট্র্যাকারে লেখা হয়েছে", "JazakAllahu khairan! Saved to your tracker")
      : response === "prayed" ? L("আলহামদুলিল্লাহ! ট্র্যাকারে লেখা হয়েছে", "Alhamdulillah! Saved to your tracker")
      : L("ঠিক আছে, আজকের রিমাইন্ডার বন্ধ করা হলো", "OK, reminders for this prayer stopped"));
    setAnswers((a) => ({ ...a, [prayer]: response }));
  };

  return (
    <Card>
      <SectionTitle right={<Link to="/namaz/notifications" className="text-sm text-primary hover:underline">{L("জামাত সেটিংস", "Jamaat settings")}</Link>}>
        🕌 {L("আজকের জামাত", "Today's jamaat")}{mosque ? ` · ${mosque.name}` : ""}
      </SectionTitle>
      <ul className="divide-y divide-gray-100 dark:divide-slate-700">
        {Object.entries(jt).map(([p, at]) => {
          const mins = (at.getTime() - now.getTime()) / 60000;
          const open = mins <= (jp.lead_minutes || 30) && mins > -240; // from the first reminder until 4h after
          const done = answers[p];
          return (
            <li key={p} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span><strong>{prayerLabel(p, lang)}</strong> <span className="ms-1 text-gray-600 dark:text-slate-300">{clock(at, timeZone, lang)}</span></span>
              {done ? (
                <span className="rounded-full bg-green-100 px-3 py-1 text-xs text-green-800 dark:bg-green-900/40 dark:text-green-200">{RESPONSE_LABEL[done][lang === "en" ? 1 : 0]}</span>
              ) : open ? (
                <span className="flex flex-wrap gap-2">
                  {(mins > 0 ? ["going", "later"] : ["prayed", "later"]).map((r) => (
                    <Button key={r} variant={r === "later" ? "outline" : "primary"} className="!min-h-[34px] !px-3 !py-1" disabled={Boolean(busy)} onClick={() => answer(p, r)}>
                      {RESPONSE_LABEL[r][lang === "en" ? 1 : 0]}
                    </Button>
                  ))}
                </span>
              ) : null}
            </li>
          );
        })}
      </ul>
    </Card>
  );
};
export default JamaatToday;
