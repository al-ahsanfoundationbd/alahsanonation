/* eslint-disable react/prop-types */
import { useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { useNamaz } from "../context/NamazContext";
import { Button, Card } from "./ui";
import { pushSupported, subscribePush } from "../lib/push";
import { announceJamaatChange } from "../hooks/useJamaat";
import { adhanSoundOn, playAdhan, setAdhanSound, stopAdhan, adhanUrl } from "../lib/adhan";

const ALL_AT_TIME = { fajr: [0], dhuhr: [0], asr: [0], maghrib: [0], isha: [0] };

/**
 * "Turn on reminders" in one tap: push on this device (when the browser allows),
 * in-app on, the adhan at the start of every waqt, and jamaat reminders every
 * 5 minutes from the waqt until the jamaat at the user's mosque (or the admin's
 * default mosque). Everything else is managed from the admin panel.
 */
const OneTapReminder = ({ jamaat }) => {
  const { lang, user, supabase, platform } = useNamaz();
  const L = (bn, en) => (lang === "en" ? en : bn);
  const [busy, setBusy] = useState(false);
  const [sound, setSound] = useState(adhanSoundOn());
  const { loaded, jp, mosque, reload } = jamaat;

  if (!user) {
    return (
      <Card className="border-primary/40 bg-gradient-to-br from-blue-50 to-white dark:from-slate-800 dark:to-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-lg font-semibold">🔔 {L("নামাজের রিমাইন্ডার", "Prayer reminders")}</p>
            <p className="text-sm text-gray-600 dark:text-slate-300">{L("ওয়াক্ত হলেই আজান, তারপর জামাত পর্যন্ত ৫ মিনিট পর পর মনে করিয়ে দেওয়া হবে। শুরু করতে লগইন করুন।", "The adhan when the waqt begins, then a reminder every 5 minutes until the jamaat. Sign in to start.")}</p>
          </div>
          <Link to="/namaz/login" className="inline-flex min-h-[44px] items-center rounded-xl bg-primary px-5 text-base font-semibold text-white">{L("লগইন করে চালু করুন", "Sign in to turn on")}</Link>
        </div>
      </Card>
    );
  }
  if (!loaded) return null;
  const on = Boolean(jp?.enabled);

  const turnOn = async () => {
    setBusy(true);
    try {
      let pushOk = false;
      if (pushSupported()) {
        try { await subscribePush(supabase, user.id); pushOk = true; } catch (e) {
          if (e?.message === "blocked") toast(L("নোটিফিকেশনের অনুমতি বন্ধ, তাই শুধু অ্যাপের ভেতরে রিমাইন্ডার আসবে।", "Notifications are blocked, so reminders will show inside the app only."), { icon: "ℹ️" });
        }
      }
      const { data: current } = await supabase.from("notification_preferences").select("prayer_offsets,push_consent_at").eq("user_id", user.id).maybeSingle();
      const offsets = { ...ALL_AT_TIME };
      for (const [k, v] of Object.entries(current?.prayer_offsets || {})) offsets[k] = [...new Set([...(Array.isArray(v) ? v : []), 0])];
      const prefs = { user_id: user.id, in_app_enabled: true, prayer_offsets: offsets, language: lang === "en" ? "en" : "bn" };
      if (pushOk) { prefs.push_enabled = true; prefs.push_consent_at = current?.push_consent_at || new Date().toISOString(); }
      const a = await supabase.from("notification_preferences").upsert(prefs, { onConflict: "user_id" });
      if (a.error) throw a.error;
      const b = await supabase.from("jamaat_preferences").upsert({
        user_id: user.id, enabled: true, start_from_waqt: true, repeat_minutes: 5,
      }, { onConflict: "user_id" });
      if (b.error) throw b.error;
      toast.success(L("আলহামদুলিল্লাহ! রিমাইন্ডার চালু হয়েছে", "Alhamdulillah! Reminders are on"));
      announceJamaatChange(); reload();
    } catch (e) {
      toast.error(e?.message || L("সমস্যা হয়েছে", "Something went wrong"));
    }
    setBusy(false);
  };

  const turnOff = async () => {
    setBusy(true);
    const { error } = await supabase.from("jamaat_preferences").update({ enabled: false }).eq("user_id", user.id);
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(L("জামাত রিমাইন্ডার বন্ধ করা হলো", "Jamaat reminders turned off"));
    announceJamaatChange(); reload();
  };

  const toggleSound = async () => {
    const next = !sound;
    setSound(next); setAdhanSound(next);
    if (next) { if (await playAdhan(adhanUrl(platform))) setTimeout(stopAdhan, 4000); }
  };

  if (!on) {
    return (
      <Card className="border-primary/40 bg-gradient-to-br from-blue-50 to-white dark:from-slate-800 dark:to-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-lg font-semibold">🔔 {L("এক ক্লিকে রিমাইন্ডার চালু করুন", "Turn on reminders in one tap")}</p>
            <p className="text-sm text-gray-600 dark:text-slate-300">{L("ওয়াক্ত হলেই সুন্দর বার্তাসহ আজান, তারপর জামাত শুরু হওয়া পর্যন্ত ৫ মিনিট পর পর মনে করিয়ে দেওয়া হবে। আর কিছু সেট করতে হবে না।", "A kind message and the adhan when the waqt begins, then a reminder every 5 minutes until the jamaat. Nothing else to set up.")}</p>
          </div>
          <Button className="!min-h-[48px] !rounded-xl !px-6 !text-base" onClick={turnOn} disabled={busy}>{busy ? "…" : L("রিমাইন্ডার সেট করুন", "Set reminders")}</Button>
        </div>
      </Card>
    );
  }

  return (
    <Card className="border-green-300 bg-green-50/60 dark:border-green-700 dark:bg-green-900/20">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-semibold text-green-800 dark:text-green-200">✅ {L("রিমাইন্ডার চালু আছে", "Reminders are on")}</p>
          <p className="text-sm text-gray-600 dark:text-slate-300">
            {mosque ? `🕌 ${mosque.name}` : L("মসজিদ এখনো ঠিক হয়নি — অ্যাডমিন ঠিক করে দিলেই জামাতের রিমাইন্ডার শুরু হবে।", "No mosque yet — jamaat reminders start as soon as the admin sets one.")}
            {jp.start_from_waqt ? ` · ${L("ওয়াক্ত থেকে জামাত পর্যন্ত", "from the waqt until the jamaat")} · ${lang === "en" ? jp.repeat_minutes : new Intl.NumberFormat("bn-BD").format(jp.repeat_minutes)} ${L("মিনিট পর পর", "min apart")}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={toggleSound} aria-pressed={sound}>{sound ? "🔊" : "🔇"} {L("আজানের শব্দ", "Adhan sound")}</Button>
          <Link to="/namaz/report" className="inline-flex min-h-[40px] items-center rounded-lg border border-gray-300 bg-white px-4 text-sm font-medium dark:border-slate-600 dark:bg-slate-800">📊 {L("রিপোর্ট", "Report")}</Link>
          <Button variant="ghost" onClick={turnOff} disabled={busy}>{L("বন্ধ করুন", "Turn off")}</Button>
        </div>
      </div>
    </Card>
  );
};
export default OneTapReminder;
