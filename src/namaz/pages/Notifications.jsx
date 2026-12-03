import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { FaTrash } from "react-icons/fa";
import { useNamaz } from "../context/NamazContext";
import { Button, Card, Field, Notice, SectionTitle, Toggle, inputCls } from "../components/ui";
import { PRAYERS } from "../lib/prayer";
import { prayerLabel } from "../lib/format";
import { VAPID_PUBLIC_KEY, currentSubscription, pushSupported, subscribePush, unsubscribePush } from "../lib/push";
import { localNumber } from "../i18n";
import JamaatSettings from "../components/JamaatSettings";
import SetupGuide from "../components/SetupGuide";

const OFFSETS = [60, 30, 15, 5, 0];

const Notifications = () => {
  const { t, lang, user, supabase, emailVerified, platform } = useNamaz();
  const [prefs, setPrefs] = useState(null);
  const [consent, setConsent] = useState(false);
  const [devices, setDevices] = useState([]);
  const [thisEndpoint, setThisEndpoint] = useState(null);
  const [busy, setBusy] = useState(false);
  const [logs, setLogs] = useState([]);
  const [jamaat, setJamaat] = useState(null);

  const load = useCallback(async () => {
    if (!supabase || !user) return;
    const [p, d, l, j] = await Promise.all([
      supabase.from("notification_preferences").select("*").eq("user_id", user.id).maybeSingle(),
      supabase.from("push_subscriptions").select("id,endpoint,device_label,is_active,last_success_at,created_at").eq("user_id", user.id).order("created_at"),
      supabase.from("notification_logs").select("id,channel,status,provider,error,created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(20),
      supabase.from("jamaat_preferences").select("enabled,mosque_id,custom_times").eq("user_id", user.id).maybeSingle(),
    ]);
    setJamaat(j.data || null);
    setPrefs(p.data || { prayer_offsets: { fajr: [15, 0], dhuhr: [0], asr: [0], maghrib: [0], isha: [0] }, in_app_enabled: true, language: lang === "en" ? "en" : "bn" });
    setConsent(Boolean(p.data?.email_consent_at || p.data?.push_consent_at));
    setDevices(d.data || []);
    setLogs(l.data || []);
    const sub = await currentSubscription().catch(() => null);
    setThisEndpoint(sub?.endpoint || null);
  }, [supabase, user, lang]);
  useEffect(() => { load(); }, [load]);

  if (!user) return <Notice tone="blue" action={<Link className="rounded-lg bg-primary px-3 py-1.5 text-sm text-white" to="/namaz/login">{t("login")}</Link>}>{t("loginForReminders")}</Notice>;
  if (!prefs) return <Card>{t("loading")}</Card>;

  const set = (k, v) => setPrefs((p) => ({ ...p, [k]: v }));
  const toggleOffset = (prayer, off) => setPrefs((p) => {
    const cur = new Set(p.prayer_offsets?.[prayer] || []);
    cur.has(off) ? cur.delete(off) : cur.add(off);
    return { ...p, prayer_offsets: { ...p.prayer_offsets, [prayer]: [...cur].sort((a, b) => b - a) } };
  });

  const save = async () => {
    if ((prefs.email_enabled || prefs.push_enabled) && !consent) return toast.error(t("consent"));
    if (prefs.email_enabled && !emailVerified) return toast.error(t("emailNotVerified"));
    setBusy(true);
    const row = {
      user_id: user.id, email_enabled: !!prefs.email_enabled, push_enabled: !!prefs.push_enabled, in_app_enabled: !!prefs.in_app_enabled,
      language: prefs.language || "bn", prayer_offsets: prefs.prayer_offsets,
      jumuah_enabled: !!prefs.jumuah_enabled, jumuah_offset_minutes: Number(prefs.jumuah_offset_minutes ?? 60),
      sehri_enabled: !!prefs.sehri_enabled, sehri_offset_minutes: Number(prefs.sehri_offset_minutes ?? 30),
      iftar_enabled: !!prefs.iftar_enabled, iftar_offset_minutes: Number(prefs.iftar_offset_minutes ?? 10),
      announcements_enabled: !!prefs.announcements_enabled,
    };
    const { error } = await supabase.from("notification_preferences").upsert(row, { onConflict: "user_id" });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(t("saved")); load();
  };

  const enablePush = async () => {
    setBusy(true);
    try { await subscribePush(supabase, user.id); if (!prefs.push_enabled) set("push_enabled", true); toast.success(t("saved")); await load(); }
    catch (e) { toast.error(e.message === "unsupported" ? t("pushUnsupported") : e.message === "blocked" ? t("pushBlocked") : e.message === "not_configured" ? t("pushNotConfigured") : e.message); }
    finally { setBusy(false); }
  };
  const disablePush = async () => { setBusy(true); try { await unsubscribePush(supabase); await load(); } finally { setBusy(false); } };
  const removeDevice = async (id) => { await supabase.from("push_subscriptions").delete().eq("id", id); load(); };
  const sendTest = async () => {
    setBusy(true);
    const { data, error } = await supabase.functions.invoke("notification-test", { body: { language: prefs.language } });
    setBusy(false);
    if (error) return toast.error(error.message || t("error"));
    toast.success(`${t("testQueued")} ${data?.channels ? `(${data.channels.join(", ")})` : ""}`);
    setTimeout(load, 4000);
  };

  const globalPaused = platform.notifications_global?.paused;
  const L = (bn, en) => (lang === "en" ? en : bn);
  const inFrame = typeof window !== "undefined" && window.top !== window.self;
  const pushReady = pushSupported() && Boolean(VAPID_PUBLIC_KEY);
  const pushSaved = Boolean(prefs.id && prefs.push_enabled);
  const jamaatReady = Boolean(jamaat?.enabled && (jamaat.mosque_id || Object.values(jamaat.custom_times || {}).some(Boolean)));
  const testSent = logs.some((l) => l.channel === "push" && l.status === "sent");
  const guideSteps = [
    {
      title: L("অ্যাপটি আলাদা ট্যাবে খুলুন বা হোম স্ক্রিনে যোগ করুন", "Open the app in its own tab or add it to your home screen"),
      body: inFrame
        ? L("এখন অ্যাপটি অন্য পেজের ভেতরে খোলা, এখানে ব্রাউজার নোটিফিকেশনের অনুমতি চায় না। ওয়েবসাইটটি সরাসরি ব্রাউজারে খুলুন।", "The app is open inside another page, where browsers won't ask for notification permission. Open the website directly in your browser.")
        : L("ভালো ফল পেতে ব্রাউজারের মেনু (⋮) থেকে \"হোম স্ক্রিনে যোগ করুন\" / \"Install app\" চাপুন। আইফোনে Safari-র শেয়ার বাটন → \"Add to Home Screen\" দিয়ে খুলতে হবে (iOS ১৬.৪ বা নতুন)।", "For best results use the browser menu (⋮) → \"Add to Home screen\" / \"Install app\". On iPhone, use Safari Share → \"Add to Home Screen\" and open it from there (iOS 16.4+)."),
      done: inFrame ? false : undefined,
    },
    {
      title: L("\"পুশ নোটিফিকেশন\" চালু করে সম্মতি দিন ও সংরক্ষণ করুন", "Turn on \"Push\", tick consent and save"),
      body: L("নিচের \"চ্যানেল\" অংশে পুশ টগল চালু করুন, সম্মতির বক্সে টিক দিন, তারপর \"সংরক্ষণ\" চাপুন।", "In the Channels card below, switch on Push, tick the consent box, then press Save."),
      done: pushSaved,
    },
    {
      title: L("এই ফোনে পুশ চালু করুন", "Enable push on this device"),
      body: !pushSupported()
        ? L("এই ব্রাউজার পুশ সমর্থন করে না। Chrome (অ্যান্ড্রয়েড) বা হোম স্ক্রিনে যোগ করা Safari (আইফোন) ব্যবহার করুন।", "This browser doesn't support push. Use Chrome on Android, or Safari added to the home screen on iPhone.")
        : L("নিচের বাটনে চাপুন, ব্রাউজার জিজ্ঞেস করলে \"Allow / অনুমতি দিন\" চাপুন। প্রতিটি ফোন বা কম্পিউটারে আলাদা করে একবার করতে হয়।", "Tap the button below and choose \"Allow\" when the browser asks. Do this once on every phone or computer."),
      done: Boolean(thisEndpoint),
      action: pushReady && !inFrame ? <Button onClick={enablePush} disabled={busy}>🔔 {t("enablePush")}</Button> : null,
    },
    {
      title: L("জামাতের রিমাইন্ডার চালু করে মসজিদ বেছে নিন", "Turn on jamaat reminders and pick your mosque"),
      body: L("নিচের \"জামাতের রিমাইন্ডার\" অংশে টগল চালু করুন, তালিকা থেকে আপনার মসজিদ বেছে নিন (না থাকলে নিজে সময় লিখুন), কত আগে থেকে ও কত মিনিট পর পর মনে করাবে ঠিক করে \"সংরক্ষণ\" চাপুন।", "In the Jamaat reminders card, switch it on, pick your mosque (or type your own times), choose how early and how often to remind, then press Save."),
      done: jamaatReady,
    },
    {
      title: L("একটি পরীক্ষামূলক নোটিফিকেশন পাঠান", "Send a test notification"),
      body: L("কয়েক সেকেন্ডের মধ্যে ফোনে নোটিফিকেশন আসা উচিত। নিচের \"ডেলিভারি ইতিহাস\"-এ ফলাফল দেখা যাবে।", "A notification should arrive within a few seconds. Check the result in Delivery history below."),
      done: testSent,
      action: prefs.id ? <Button variant="outline" onClick={sendTest} disabled={busy}>{t("sendTest")}</Button> : null,
    },
  ];

  return (
    <>
      {globalPaused && <Notice tone="gold">⏸ {t("remindersTitle")}: paused by administrator</Notice>}
      {prefs.admin_paused && <Notice tone="gold">⏸ Your reminders were paused by an administrator.</Notice>}
      <SetupGuide
        lang={lang}
        title={L("নোটিফিকেশন সেটআপ গাইড", "Notification setup guide")}
        doneLabel={L("সব প্রস্তুত", "All set")}
        steps={guideSteps}
        tip={L("নোটিফিকেশন না এলে: ব্রাউজারের সাইট সেটিংসে (ঠিকানার পাশে 🔒) নোটিফিকেশন \"Allow\" করুন, ফোনের ব্যাটারি সেভার থেকে ব্রাউজারকে বাদ দিন, তারপর আবার ৩ নম্বর ধাপ করুন।", "No notification? Allow notifications in the browser's site settings (🔒 next to the address), exclude the browser from battery saver, then repeat step 3.")}
      />
      <Card>
        <SectionTitle>{t("channels")}</SectionTitle>
        <div className="divide-y divide-gray-100 dark:divide-slate-700">
          <Toggle label={t("inApp")} description={t("inAppHelp")} checked={prefs.in_app_enabled} onChange={(v) => set("in_app_enabled", v)} />
          <Toggle label={t("email")} description={emailVerified ? `${t("emailHelp")} (${user.email})` : t("emailNotVerified")} checked={prefs.email_enabled} disabled={!emailVerified} onChange={(v) => set("email_enabled", v)} />
          <Toggle label={t("push")} description={t("pushHelp")} checked={prefs.push_enabled} onChange={(v) => set("push_enabled", v)} />
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Field label={t("emailLang")}>
            <select className={inputCls} value={prefs.language || "bn"} onChange={(e) => set("language", e.target.value)}>
              <option value="bn">বাংলা</option><option value="en">English</option>
            </select>
          </Field>
        </div>
        <label className="mt-4 flex items-start gap-2 text-sm">
          <input type="checkbox" className="checkbox checkbox-primary checkbox-sm mt-0.5" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>{t("consent")}</span>
        </label>
      </Card>

      <Card>
        <SectionTitle>{t("timing")}</SectionTitle>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead><tr><th className="p-2 text-start" />{OFFSETS.map((o) => <th key={o} className="p-2 text-center font-medium">{o === 0 ? t("atTime") : `${localNumber(o, lang)} ${t("minBefore")}`}</th>)}</tr></thead>
            <tbody>
              {PRAYERS.map((p) => (
                <tr key={p} className="border-t border-gray-100 dark:border-slate-700">
                  <td className="p-2 font-semibold">{prayerLabel(p, lang)}</td>
                  {OFFSETS.map((o) => (
                    <td key={o} className="p-2 text-center">
                      <input type="checkbox" className="checkbox checkbox-primary checkbox-sm" aria-label={`${prayerLabel(p, lang)} ${o}`}
                        checked={(prefs.prayer_offsets?.[p] || []).includes(o)} onChange={() => toggleOffset(p, o)} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-4 grid gap-2 divide-y divide-gray-100 dark:divide-slate-700">
          {[["jumuah", t("jumuah")], ["sehri", t("sehri")], ["iftar", t("iftar")]].map(([k, label]) => (
            <div key={k} className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <Toggle label={label} checked={prefs[`${k}_enabled`]} onChange={(v) => set(`${k}_enabled`, v)} />
              <label className="flex items-center gap-2 text-sm">{t("minutesBefore")}
                <select className="select select-bordered select-sm dark:bg-slate-900" value={prefs[`${k}_offset_minutes`] ?? (k === "jumuah" ? 60 : k === "sehri" ? 30 : 10)}
                  onChange={(e) => set(`${k}_offset_minutes`, Number(e.target.value))}>
                  {[120, 90, 60, 45, 30, 20, 15, 10, 5, 0].map((n) => <option key={n} value={n}>{localNumber(n, lang)}</option>)}
                </select>
              </label>
            </div>
          ))}
          <Toggle label={t("announcements")} checked={prefs.announcements_enabled} onChange={(v) => set("announcements_enabled", v)} />
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={save} disabled={busy}>{t("save")}</Button>
          <Button variant="outline" onClick={sendTest} disabled={busy}>{t("sendTest")}</Button>
        </div>
      </Card>

      <JamaatSettings onSaved={load} channelsOn={Boolean(prefs.id && (prefs.push_enabled || prefs.email_enabled || prefs.in_app_enabled))} />

      <Card>
        <SectionTitle>{t("devices")}</SectionTitle>
        {!pushSupported() ? <Notice tone="gold">{t("pushUnsupported")}</Notice> : !VAPID_PUBLIC_KEY ? <Notice tone="gold">{t("pushNotConfigured")}</Notice> : (
          <div className="mb-3">{thisEndpoint ? <Button variant="outline" onClick={disablePush} disabled={busy}>{t("disablePush")}</Button> : <Button onClick={enablePush} disabled={busy}>{t("enablePush")}</Button>}</div>
        )}
        {devices.length === 0 ? <p className="text-sm text-gray-500">{t("noData")}</p> : (
          <ul className="divide-y divide-gray-100 text-sm dark:divide-slate-700">
            {devices.map((d) => (
              <li key={d.id} className="flex items-center justify-between py-2">
                <span>{d.device_label || "Device"} {d.endpoint === thisEndpoint && <span className="ms-1 rounded-full bg-blue-100 px-2 text-xs text-blue-700">✓</span>} {!d.is_active && <span className="text-xs text-red-500">(inactive)</span>}</span>
                <Button variant="ghost" className="text-red-600" onClick={() => removeDevice(d.id)} aria-label={t("remove")}><FaTrash /></Button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <SectionTitle>{t("deliveryHistory")}</SectionTitle>
        {logs.length === 0 ? <p className="text-sm text-gray-500">{t("noData")}</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-gray-500"><th className="p-2 text-start">{t("time")}</th><th className="p-2 text-start">{t("channel")}</th><th className="p-2 text-start">{t("status")}</th></tr></thead>
              <tbody>{logs.map((l) => (
                <tr key={l.id} className="border-t border-gray-100 dark:border-slate-700">
                  <td className="p-2">{new Date(l.created_at).toLocaleString()}</td><td className="p-2">{l.channel}</td>
                  <td className={`p-2 ${l.status === "sent" ? "text-green-600" : l.status === "failed" ? "text-red-600" : "text-gray-500"}`}>{l.status}{l.error ? ` — ${l.error}` : ""}</td>
                </tr>))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
};
export default Notifications;
