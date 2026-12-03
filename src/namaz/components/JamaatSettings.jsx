/* eslint-disable react/prop-types */
import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useNamaz } from "../context/NamazContext";
import { Button, Card, Field, Notice, SectionTitle, Toggle, inputCls } from "./ui";
import { prayerLabel } from "../lib/format";
import { JAMAAT_KEYS, JAMAAT_LEADS, JAMAAT_REPEATS, isValidJamaatSpec, jamaatPolicy } from "../lib/jamaat";
import { localNumber } from "../i18n";

const EMPTY = { enabled: false, mosque_id: null, custom_times: {}, lead_minutes: 30, repeat_minutes: 5, start_from_waqt: true };

/** Jamaat reminders: pick a mosque (or your own times) and how early to start reminding. */
const JamaatSettings = ({ channelsOn, onSaved }) => {
  const { lang, user, supabase, platform } = useNamaz();
  const L = (bn, en) => (lang === "en" ? en : bn);
  // With the admin in control, users only pick their mosque and turn it on/off.
  const policy = jamaatPolicy(platform?.jamaat_reminders);
  const simple = policy.admin_controlled;
  const [mosques, setMosques] = useState([]);
  const [jp, setJp] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!supabase || !user) return;
    const [m, p] = await Promise.all([
      supabase.from("mosques").select("id,name,area,jamaat_times,is_default").eq("is_active", true).order("name"),
      supabase.from("jamaat_preferences").select("*").eq("user_id", user.id).maybeSingle(),
    ]);
    setMosques(m.data || []);
    setJp(p.data ? { ...EMPTY, ...p.data, custom_times: p.data.custom_times || {} } : EMPTY);
  }, [supabase, user]);
  useEffect(() => { load(); }, [load]);

  if (!jp) return null;
  const defaultMosque = mosques.find((m) => m.is_default) || null;
  const mosque = mosques.find((m) => m.id === jp.mosque_id) || defaultMosque;
  const set = (k, v) => setJp((p) => ({ ...p, [k]: v }));
  const setTime = (k, v) => setJp((p) => ({ ...p, custom_times: { ...p.custom_times, [k]: v } }));

  const save = async () => {
    const custom = Object.fromEntries(Object.entries(jp.custom_times || {}).map(([k, v]) => [k, String(v || "").trim()]).filter(([, v]) => v));
    const bad = Object.entries(custom).find(([, v]) => !isValidJamaatSpec(v));
    if (bad) return toast.error(L(`${prayerLabel(bad[0], lang)}: সময় "১৩:৩০" বা "+১০" ধরনে লিখুন`, `${prayerLabel(bad[0], lang)}: use "13:30" or "+10"`));
    const hasAny = simple ? Boolean(mosque) : ["fajr", "dhuhr", "asr", "maghrib", "isha"].some((k) => custom[k] || isValidJamaatSpec(mosque?.jamaat_times?.[k]));
    if (jp.enabled && !hasAny) return toast.error(simple ? L("একটি মসজিদ বেছে নিন", "Pick a mosque") : L("একটি মসজিদ বেছে নিন অথবা নিজের জামাতের সময় দিন", "Pick a mosque or enter your own jamaat times"));
    setBusy(true);
    const row = simple
      ? { user_id: user.id, enabled: !!jp.enabled, mosque_id: jp.mosque_id || null }
      : { user_id: user.id, enabled: !!jp.enabled, mosque_id: jp.mosque_id || null, custom_times: custom,
          lead_minutes: Number(jp.lead_minutes), repeat_minutes: Number(jp.repeat_minutes), start_from_waqt: !!jp.start_from_waqt };
    const { error } = await supabase.from("jamaat_preferences").upsert(row, { onConflict: "user_id" });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(L("জামাত রিমাইন্ডার সংরক্ষণ হয়েছে", "Jamaat reminders saved")); load(); onSaved?.();
  };

  return (
    <Card>
      <SectionTitle>🕌 {L("জামাতের রিমাইন্ডার", "Jamaat reminders")}</SectionTitle>
      <p className="mb-2 text-sm text-gray-600 dark:text-slate-300">
        {L("ওয়াক্ত শুরু হলেই আজানের বার্তা যাবে, তারপর জামাত শুরু হওয়া পর্যন্ত নির্দিষ্ট মিনিট পর পর পুশ নোটিফিকেশন আসবে, যতক্ষণ না আপনি \"প্রস্তুত হচ্ছি\" বা \"পরে পড়ব\" চাপেন। ইমেইল ও ইনবক্সে একবারই যাবে।",
          "The adhan message goes out when the waqt begins, then push notifications repeat until the jamaat starts, unless you tap \"Getting ready\" or \"Later\". Email and inbox get one message.")}
      </p>
      {!channelsOn && <div className="mb-2"><Notice tone="gold">{L("উপরে অন্তত একটি চ্যানেল (পুশ, ইমেইল বা ইনবক্স) চালু করে সংরক্ষণ করুন। বারবার রিমাইন্ডার শুধু পুশে আসে।", "Turn on at least one channel above and save. Repeating reminders arrive by push only.")}</Notice></div>}
      <Toggle label={L("জামাত রিমাইন্ডার চালু", "Jamaat reminders on")} checked={jp.enabled} onChange={(v) => set("enabled", v)} />
      {simple ? (
        <>
          <Notice tone="blue">
            {policy.start_from_waqt
              ? L(`অ্যাডমিন ঠিক করে দিয়েছেন: ওয়াক্ত শুরু থেকে জামাত শুরু পর্যন্ত ${localNumber(policy.repeat_minutes, lang)} মিনিট পর পর। জামাতের সময় মসজিদের ক্যালেন্ডার থেকে নিজে থেকেই আসে।`, `Set by the admin: every ${policy.repeat_minutes} minutes from the waqt until the jamaat. Jamaat times come from the mosque's calendar automatically.`)
              : L(`অ্যাডমিন ঠিক করে দিয়েছেন: জামাত পর্যন্ত ${localNumber(policy.repeat_minutes, lang)} মিনিট পর পর।`, `Set by the admin: every ${policy.repeat_minutes} minutes until the jamaat.`)}
          </Notice>
          <div className="mt-3 max-w-md">
            <Field label={L("আমার মসজিদ", "My mosque")}>
              <select className={inputCls} value={jp.mosque_id || ""} onChange={(e) => set("mosque_id", e.target.value || null)}>
                <option value="">{defaultMosque ? L(`— অ্যাডমিনের নির্ধারিত (${defaultMosque.name}) —`, `— Admin's default (${defaultMosque.name}) —`) : L("— মসজিদ বেছে নিন —", "— Pick a mosque —")}</option>
                {mosques.map((m) => <option key={m.id} value={m.id}>{m.name}{m.area ? ` (${m.area})` : ""}</option>)}
              </select>
            </Field>
          </div>
        </>
      ) : (
        <>
          <Toggle label={L("ওয়াক্ত শুরু থেকেই রিমাইন্ডার", "Start at the waqt")} description={L("চালু থাকলে আজানের সময় থেকে জামাত পর্যন্ত মনে করানো হবে; বন্ধ থাকলে জামাতের নির্দিষ্ট মিনিট আগে থেকে।", "On: from the adhan until the jamaat. Off: from a set number of minutes before the jamaat.")} checked={jp.start_from_waqt} onChange={(v) => set("start_from_waqt", v)} />
          <div className="mt-2 grid gap-3 sm:grid-cols-3">
            <Field label={L("আমার মসজিদ", "My mosque")}>
              <select className={inputCls} value={jp.mosque_id || ""} onChange={(e) => set("mosque_id", e.target.value || null)}>
                <option value="">{defaultMosque ? L(`— অ্যাডমিনের নির্ধারিত (${defaultMosque.name}) —`, `— Admin's default (${defaultMosque.name}) —`) : L("— নিজে সময় দেব —", "— I'll enter my own times —")}</option>
                {mosques.map((m) => <option key={m.id} value={m.id}>{m.name}{m.area ? ` (${m.area})` : ""}</option>)}
              </select>
            </Field>
            <Field label={L("জামাতের কত আগে থেকে", "Start reminding")}>
              <select className={inputCls} disabled={jp.start_from_waqt} value={jp.lead_minutes} onChange={(e) => set("lead_minutes", Number(e.target.value))}>
                {JAMAAT_LEADS.map((n) => <option key={n} value={n}>{n === 60 ? L("১ ঘণ্টা আগে", "1 hour before") : `${localNumber(n, lang)} ${L("মিনিট আগে", "minutes before")}`}</option>)}
              </select>
            </Field>
            <Field label={L("কত মিনিট পর পর", "Repeat every")}>
              <select className={inputCls} value={jp.repeat_minutes} onChange={(e) => set("repeat_minutes", Number(e.target.value))}>
                {JAMAAT_REPEATS.map((n) => <option key={n} value={n}>{localNumber(n, lang)} {L("মিনিট", "minutes")}</option>)}
              </select>
            </Field>
          </div>
          <p className="mt-4 mb-2 text-sm font-medium">{L("জামাতের সময়", "Jamaat times")}</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {JAMAAT_KEYS.map((k) => (
              <Field key={k} label={prayerLabel(k, lang)} hint={mosque?.jamaat_times?.[k] ? `${L("মসজিদ", "Mosque")}: ${mosque.jamaat_times[k]}` : null}>
                <input className={inputCls} inputMode="numeric" placeholder={mosque?.jamaat_times?.[k] || "13:30 / +10"}
                  value={jp.custom_times?.[k] || ""} onChange={(e) => setTime(k, e.target.value)} aria-label={`${prayerLabel(k, lang)} jamaat`} />
              </Field>
            ))}
          </div>
          <p className="mt-2 text-xs text-gray-500 dark:text-slate-400">
            {L("২৪ ঘণ্টা ধরনে লিখুন (যেমন যোহর ১৩:৩০), অথবা \"+১০\" মানে ওয়াক্ত শুরুর ১০ মিনিট পর (মাগরিবের জন্য সুবিধাজনক)। খালি রাখলে মসজিদের সময় ধরা হবে।",
              "Use 24-hour time (e.g. Dhuhr 13:30), or \"+10\" for 10 minutes after the waqt begins (handy for Maghrib). Leave blank to use the mosque's time.")}
          </p>
        </>
      )}
      <Button className="mt-4" onClick={save} disabled={busy}>{L("সংরক্ষণ", "Save")}</Button>
    </Card>
  );
};
export default JamaatSettings;
