import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { FaCrosshairs, FaKeyboard, FaStar, FaTrash } from "react-icons/fa";
import { useNamaz } from "../context/NamazContext";
import { Button, Card, Field, Notice, SectionTitle, inputCls } from "../components/ui";
import { BD_DISTRICTS, BD_DIVISIONS } from "../data/bangladesh";
import { FALLBACK_METHODS } from "../data/methods";
import { COUNTRY_CODES, countryName, getGpsPosition, lookupTimezone, reverseGeocode, searchCities } from "../lib/location";
import { ALL_TIMES } from "../lib/prayer";
import { prayerLabel } from "../lib/format";
import { langMeta } from "../i18n";

const TIMEZONES = (() => { try { return Intl.supportedValuesOf("timeZone"); } catch { return ["Asia/Dhaka", "UTC"]; } })();

function LocationSection() {
  const { t, lang, user, locations, addLocation, setDefaultLocation, removeLocation, activeLocation } = useNamaz();
  const [mode, setMode] = useState(null);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState(null);
  const [country, setCountry] = useState("BD");
  const [division, setDivision] = useState("");
  const [district, setDistrict] = useState("");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const locale = langMeta(lang).locale;

  const useGps = async () => {
    setBusy(true);
    try {
      const pos = await getGpsPosition();
      const [geo, tz] = await Promise.all([reverseGeocode(pos.latitude, pos.longitude, lang), lookupTimezone(pos.latitude, pos.longitude)]);
      setDraft({ ...geo, latitude: +pos.latitude.toFixed(5), longitude: +pos.longitude.toFixed(5), timezone: tz, source: "gps",
        label: [geo.city || geo.district, geo.country].filter(Boolean).join(", ") || `${pos.latitude.toFixed(3)}, ${pos.longitude.toFixed(3)}` });
    } catch (e) {
      toast.error(e.message === "denied" ? t("gpsDenied") : t("error"));
    } finally { setBusy(false); }
  };

  const pickDistrict = (name) => {
    setDistrict(name);
    const d = BD_DISTRICTS.find((x) => x.name === name);
    if (!d) { setDraft(null); return; }
    const div = BD_DIVISIONS.find((x) => x.id === d.division);
    setDraft({ label: lang === "bn" ? `${d.bn}, বাংলাদেশ` : `${d.name}, Bangladesh`, city: d.name, district: d.name, division: div?.name,
      country: "Bangladesh", country_code: "BD", latitude: d.lat, longitude: d.lng, timezone: "Asia/Dhaka", source: "manual" });
  };

  const runSearch = async (e) => {
    e.preventDefault();
    setBusy(true);
    try { setResults(await searchCities(query, { countryCode: country === "ALL" ? undefined : country, lang })); }
    catch { toast.error(t("error")); } finally { setBusy(false); }
  };

  const save = async () => {
    if (!draft) return;
    setBusy(true);
    try { await addLocation(draft, true); toast.success(t("saved")); setDraft(null); setMode(null); setResults([]); }
    catch (e) { toast.error(e.message || t("error")); } finally { setBusy(false); }
  };

  const districts = BD_DISTRICTS.filter((d) => d.division === division).sort((a, b) => a.name.localeCompare(b.name));

  return (
    <Card>
      <SectionTitle>{t("locationTitle")}</SectionTitle>
      {!user && <div className="mb-3"><Notice tone="blue">{t("guestNote")}</Notice></div>}
      <p className="mb-3 text-sm font-medium">{t("locationSource")}</p>
      <div className="grid gap-3 sm:grid-cols-2" role="radiogroup">
        {[["gps", <FaCrosshairs key="g" />, t("gps"), t("gpsHelp")], ["manual", <FaKeyboard key="m" />, t("manual"), `${t("division")} / ${t("district")} / ${t("city")}`]].map(([key, icon, label, help]) => (
          <button key={key} type="button" role="radio" aria-checked={mode === key} onClick={() => { setMode(key); setDraft(null); }}
            className={`rounded-xl border p-4 text-start transition ${mode === key ? "border-primary bg-blue-50 ring-2 ring-blue-200 dark:bg-blue-500/10" : "border-gray-200 hover:border-blue-300 dark:border-slate-700"}`}>
            <span className="flex items-center gap-2 font-semibold">{icon}{label}</span>
            <span className="mt-1 block text-xs text-gray-500 dark:text-slate-400">{help}</span>
          </button>
        ))}
      </div>

      {mode === "gps" && (
        <div className="mt-4"><Button onClick={useGps} disabled={busy}><FaCrosshairs />{busy ? t("loading") : t("useGps")}</Button></div>
      )}

      {mode === "manual" && (
        <div className="mt-4 space-y-4">
          <Field label={t("country")}>
            <select className={inputCls} value={country} onChange={(e) => { setCountry(e.target.value); setDraft(null); setResults([]); }}>
              {COUNTRY_CODES.map((c) => <option key={c} value={c}>{countryName(c, locale)}</option>)}
              <option value="ALL">🌐 {t("searchCity")}</option>
            </select>
          </Field>
          {country === "BD" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t("division")}>
                <select className={inputCls} value={division} onChange={(e) => { setDivision(e.target.value); setDistrict(""); setDraft(null); }}>
                  <option value="">—</option>
                  {BD_DIVISIONS.map((d) => <option key={d.id} value={d.id}>{lang === "bn" ? d.bn : d.name}</option>)}
                </select>
              </Field>
              <Field label={t("district")}>
                <select className={inputCls} value={district} disabled={!division} onChange={(e) => pickDistrict(e.target.value)}>
                  <option value="">—</option>
                  {districts.map((d) => <option key={d.name} value={d.name}>{lang === "bn" ? d.bn : d.name}</option>)}
                </select>
              </Field>
            </div>
          )}
          <form onSubmit={runSearch} className="flex gap-2">
            <input className={inputCls} value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("searchCity")} aria-label={t("searchCity")} />
            <Button type="submit" variant="outline" disabled={busy || query.trim().length < 2}>{t("search")}</Button>
          </form>
          {results.length > 0 && (
            <ul className="max-h-60 divide-y divide-gray-100 overflow-auto rounded-lg border border-gray-200 dark:divide-slate-700 dark:border-slate-700">
              {results.map((r, i) => (
                <li key={`${r.latitude}-${i}`}>
                  <button type="button" className="w-full px-3 py-2 text-start text-sm hover:bg-blue-50 dark:hover:bg-slate-700"
                    onClick={() => setDraft({ ...r, source: "manual" })}>
                    {r.label} <span className="text-xs text-gray-500">({r.timezone})</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {draft && (
        <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50/50 p-4 dark:border-blue-500/30 dark:bg-blue-500/5">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t("city")}><input className={inputCls} value={draft.label} onChange={(e) => setDraft({ ...draft, label: e.target.value })} /></Field>
            <Field label={t("timezone")}>
              <select className={inputCls} value={draft.timezone} onChange={(e) => setDraft({ ...draft, timezone: e.target.value })}>
                {!TIMEZONES.includes(draft.timezone) && <option value={draft.timezone}>{draft.timezone}</option>}
                {TIMEZONES.map((z) => <option key={z} value={z}>{z}</option>)}
              </select>
            </Field>
            <Field label={t("latitude")}><input type="number" step="0.0001" min="-90" max="90" className={inputCls} value={draft.latitude} onChange={(e) => setDraft({ ...draft, latitude: e.target.value })} /></Field>
            <Field label={t("longitude")}><input type="number" step="0.0001" min="-180" max="180" className={inputCls} value={draft.longitude} onChange={(e) => setDraft({ ...draft, longitude: e.target.value })} /></Field>
          </div>
          <p className="mt-2 text-xs text-gray-500 dark:text-slate-400">{[draft.division, draft.country].filter(Boolean).join(", ")} · {draft.source === "gps" ? t("gps") : t("manual")}</p>
          <Button className="mt-3" onClick={save} disabled={busy}>{t("saveLocation")}</Button>
        </div>
      )}

      {locations.length > 0 && (
        <div className="mt-6">
          <h3 className="mb-2 text-sm font-semibold">{t("savedLocations")}</h3>
          <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200 dark:divide-slate-700 dark:border-slate-700">
            {locations.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
                <span>
                  <strong>{l.label}</strong> <span className="text-xs text-gray-500">({l.source === "gps" ? "GPS" : t("manual")} · {l.timezone})</span>
                  {activeLocation.id === l.id && <span className="ms-2 rounded-full bg-[#C9A227] px-2 py-0.5 text-xs text-white">{t("active")}</span>}
                </span>
                <span className="flex gap-1">
                  {!l.is_default && <Button variant="ghost" onClick={() => setDefaultLocation(l.id).catch(() => toast.error(t("error")))}><FaStar />{t("makeDefault")}</Button>}
                  <Button variant="ghost" className="text-red-600" onClick={() => removeLocation(l.id).catch(() => toast.error(t("error")))} aria-label={t("remove")}><FaTrash /></Button>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

function CalculationSection() {
  const { t, lang, settings, saveSettings, supabase } = useNamaz();
  const [methods, setMethods] = useState(FALLBACK_METHODS);
  const [form, setForm] = useState(settings);
  const [busy, setBusy] = useState(false);
  useEffect(() => setForm(settings), [settings]);
  useEffect(() => {
    if (!supabase) return;
    supabase.from("prayer_calculation_methods").select("*").eq("is_active", true).order("sort_order")
      .then(({ data }) => { if (data?.length) setMethods(data); });
  }, [supabase]);
  const method = useMemo(() => methods.find((m) => m.code === form.method_code), [methods, form.method_code]);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const num = (v) => (v === "" || v === null || v === undefined ? null : Number(v));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await saveSettings({
        method_code: form.method_code, madhab: form.madhab, high_latitude_rule: form.high_latitude_rule,
        fajr_angle: num(form.fajr_angle), isha_angle: num(form.isha_angle),
        adjustments: Object.fromEntries(ALL_TIMES.filter((k) => k !== "sunset").map((k) => [k, Number(form.adjustments?.[k]) || 0])),
        hijri_offset_days: Number(form.hijri_offset_days) || 0, timezone_override: form.timezone_override || null,
      });
      toast.success(t("saved"));
    } catch (err) { toast.error(err.message || t("error")); } finally { setBusy(false); }
  };

  return (
    <Card>
      <SectionTitle>{t("calcTitle")}</SectionTitle>
      <form onSubmit={submit} className="space-y-4">
        <Field label={t("method")}>
          <select className={inputCls} value={form.method_code} onChange={(e) => setForm((f) => ({ ...f, method_code: e.target.value, fajr_angle: null, isha_angle: null }))}>
            {methods.map((m) => <option key={m.code} value={m.code}>{lang === "bn" ? m.name_bn : m.name_en}</option>)}
          </select>
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={`${t("fajrAngle")} (°)`} hint={method?.fajr_angle != null ? `${t("default")}: ${method.fajr_angle}°` : undefined}>
            <input type="number" step="0.1" min="10" max="22" className={inputCls} value={form.fajr_angle ?? ""} placeholder={method?.fajr_angle ?? "18"} onChange={(e) => set("fajr_angle", e.target.value)} />
          </Field>
          <Field label={`${t("ishaAngle")} (°)`} hint={method?.isha_angle != null ? `${t("default")}: ${method.isha_angle}°` : method?.code === "UmmAlQura" || method?.code === "Qatar" ? "Maghrib + 90 min" : undefined}>
            <input type="number" step="0.1" min="10" max="22" className={inputCls} value={form.isha_angle ?? ""} placeholder={method?.isha_angle ?? "18"} onChange={(e) => set("isha_angle", e.target.value)} />
          </Field>
        </div>
        <fieldset>
          <legend className="mb-1 text-sm font-medium">{t("asrMethod")}</legend>
          <div className="flex flex-wrap gap-4">
            {[["hanafi", t("hanafi")], ["shafi", t("shafi")]].map(([v, l]) => (
              <label key={v} className="flex items-center gap-2 text-sm"><input type="radio" className="radio radio-primary radio-sm" name="madhab" checked={form.madhab === v} onChange={() => set("madhab", v)} />{l}</label>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t("highLat")}>
            <select className={inputCls} value={form.high_latitude_rule} onChange={(e) => set("high_latitude_rule", e.target.value)}>
              <option value="middle_of_the_night">Middle of the night</option>
              <option value="seventh_of_the_night">Seventh of the night</option>
              <option value="twilight_angle">Twilight angle</option>
            </select>
          </Field>
          <Field label={t("timezone")}>
            <select className={inputCls} value={form.timezone_override || ""} onChange={(e) => set("timezone_override", e.target.value)}>
              <option value="">{t("default")} ({t("locationTitle")})</option>
              {TIMEZONES.map((z) => <option key={z} value={z}>{z}</option>)}
            </select>
          </Field>
        </div>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">{t("adjustments")}</legend>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
            {ALL_TIMES.filter((k) => k !== "sunset").map((k) => (
              <Field key={k} label={prayerLabel(k, lang)}>
                <input type="number" min="-30" max="30" className={inputCls} value={form.adjustments?.[k] ?? 0}
                  onChange={(e) => setForm((f) => ({ ...f, adjustments: { ...f.adjustments, [k]: e.target.value } }))} />
              </Field>
            ))}
          </div>
        </fieldset>
        <Field label={t("hijriOffset")}>
          <select className={`${inputCls} sm:w-40`} value={form.hijri_offset_days ?? 0} onChange={(e) => set("hijri_offset_days", e.target.value)}>
            {[-2, -1, 0, 1, 2].map((n) => <option key={n} value={n}>{n > 0 ? `+${n}` : n}</option>)}
          </select>
        </Field>
        <Button type="submit" disabled={busy}>{busy ? t("loading") : t("save")}</Button>
      </form>
    </Card>
  );
}

const Settings = () => (<><LocationSection /><CalculationSection /></>);
export default Settings;
