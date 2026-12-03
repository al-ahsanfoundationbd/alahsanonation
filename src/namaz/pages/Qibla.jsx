import { useEffect, useState } from "react";
import { useNamaz } from "../context/NamazContext";
import { Button, Card, Notice, SectionTitle } from "../components/ui";
import { distanceToKaaba, qiblaDirection } from "../lib/prayer";
import { localNumber } from "../i18n";

const Qibla = () => {
  const { t, lang, activeLocation } = useNamaz();
  const bearing = qiblaDirection(activeLocation.latitude, activeLocation.longitude);
  const distance = distanceToKaaba(activeLocation.latitude, activeLocation.longitude);
  const [heading, setHeading] = useState(null);
  const [compassState, setCompassState] = useState("off");

  useEffect(() => {
    if (compassState !== "on") return undefined;
    const handler = (e) => {
      let h = null;
      if (typeof e.webkitCompassHeading === "number") h = e.webkitCompassHeading;
      else if (e.absolute && typeof e.alpha === "number") h = 360 - e.alpha;
      if (h !== null) setHeading((h + 360) % 360);
    };
    const evt = "ondeviceorientationabsolute" in window ? "deviceorientationabsolute" : "deviceorientation";
    window.addEventListener(evt, handler, true);
    const timer = setTimeout(() => setHeading((h) => { if (h === null) setCompassState("unavailable"); return h; }), 4000);
    return () => { window.removeEventListener(evt, handler, true); clearTimeout(timer); };
  }, [compassState]);

  const enableCompass = async () => {
    try {
      if (typeof window.DeviceOrientationEvent?.requestPermission === "function") {
        const res = await window.DeviceOrientationEvent.requestPermission();
        if (res !== "granted") { setCompassState("unavailable"); return; }
      }
      if (!("DeviceOrientationEvent" in window)) { setCompassState("unavailable"); return; }
      setCompassState("on");
    } catch { setCompassState("unavailable"); }
  };

  const dialRotation = heading === null ? 0 : -heading;
  const delta = heading === null ? null : Math.abs(((bearing - heading + 540) % 360) - 180);
  const facing = delta !== null && delta < 5;

  return (
    <Card className="text-center">
      <SectionTitle>{t("qiblaTitle")}</SectionTitle>
      <p className="text-sm text-gray-500 dark:text-slate-400">{activeLocation.label || activeLocation.city}</p>
      <div className="relative mx-auto my-6 h-64 w-64 sm:h-72 sm:w-72" aria-label={`${t("qiblaTitle")} ${bearing.toFixed(1)}°`}>
        <div className="absolute inset-0 rounded-full border-4 border-gray-200 bg-gradient-to-b from-white to-blue-50 shadow-inner transition-transform duration-300 dark:border-slate-600 dark:from-slate-800 dark:to-slate-900"
          style={{ transform: `rotate(${dialRotation}deg)` }}>
          {[["N", 0], ["E", 90], ["S", 180], ["W", 270]].map(([l, a]) => (
            <span key={l} className={`absolute left-1/2 top-1/2 text-sm font-bold ${l === "N" ? "text-red-500" : "text-gray-500 dark:text-slate-400"}`}
              style={{ transform: `translate(-50%,-50%) rotate(${a}deg) translateY(-110px) rotate(${-a}deg)` }}>{l}</span>
          ))}
          <div className="absolute left-1/2 top-1/2 h-1/2 w-1 origin-top" style={{ transform: `translateX(-50%) rotate(${bearing + 180}deg)` }}>
            <div className={`mx-auto h-full w-2 rounded-full ${facing ? "bg-green-500" : "bg-[#C9A227]"}`} />
          </div>
          <div className="absolute left-1/2 top-1/2" style={{ transform: `translate(-50%,-50%) rotate(${bearing}deg) translateY(-92px) rotate(${-bearing}deg)` }}>
            <span className="text-2xl" role="img" aria-label="Kaaba">🕋</span>
          </div>
        </div>
        <div className="absolute left-1/2 top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary" />
      </div>
      <p className="text-4xl font-bold text-primary">{localNumber(bearing.toFixed(1), lang)}°</p>
      <p className="text-sm text-gray-600 dark:text-slate-300">{t("qiblaFromNorth")}</p>
      <p className="mt-3 text-sm">{t("distanceKaaba")}: <strong>{localNumber(Math.round(distance), lang, { useGrouping: true })} {t("km")}</strong></p>
      <div className="mt-5 space-y-3">
        {facing && <Notice tone="green">{t("facingQibla")}</Notice>}
        {compassState === "off" && <Button onClick={enableCompass}>{t("enableCompass")}</Button>}
        {compassState === "unavailable" && <Notice tone="gold">{t("compassUnavailable")}</Notice>}
        <p className="text-xs text-gray-500 dark:text-slate-400">{t("compassHelp")}</p>
      </div>
    </Card>
  );
};
export default Qibla;
