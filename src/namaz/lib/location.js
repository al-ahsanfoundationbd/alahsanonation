// Location helpers: GPS, reverse geocoding, timezone lookup and city search.
// Uses free, key-less public services (Open-Meteo, BigDataCloud client API).

export function getGpsPosition(options = {}) {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) { reject(new Error("unsupported")); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude, accuracy: pos.coords.accuracy }),
      (err) => reject(Object.assign(new Error(err.code === 1 ? "denied" : "unavailable"), { code: err.code })),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 10 * 60 * 1000, ...options }
    );
  });
}

/** Timezone of coordinates (falls back to the device timezone). */
export async function lookupTimezone(latitude, longitude, fetchImpl = fetch) {
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&timezone=auto&forecast_days=1&current=is_day`;
    const res = await fetchImpl(url);
    if (res.ok) {
      const j = await res.json();
      if (j.timezone && j.timezone !== "GMT") return j.timezone;
    }
  } catch { /* fall back */ }
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

/** City / country for coordinates. */
export async function reverseGeocode(latitude, longitude, lang = "en", fetchImpl = fetch) {
  try {
    const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=${lang === "bn" ? "bn" : "en"}`;
    const res = await fetchImpl(url);
    if (res.ok) {
      const j = await res.json();
      return {
        city: j.city || j.locality || "", district: j.principalSubdivision ? (j.city || j.locality || "") : "",
        division: j.principalSubdivision || "", country: j.countryName || "", country_code: j.countryCode || "",
      };
    }
  } catch { /* ignore */ }
  return { city: "", district: "", division: "", country: "", country_code: "" };
}

/** Search cities worldwide (optionally within a country). */
export async function searchCities(query, { countryCode, lang = "en", fetchImpl = fetch } = {}) {
  if (!query || query.trim().length < 2) return [];
  const params = new URLSearchParams({ name: query.trim(), count: "10", language: lang === "bn" ? "en" : lang, format: "json" });
  if (countryCode) params.set("countryCode", countryCode);
  const res = await fetchImpl(`https://geocoding-api.open-meteo.com/v1/search?${params}`);
  if (!res.ok) throw new Error("search failed");
  const j = await res.json();
  return (j.results || []).map((r) => ({
    label: [r.name, r.admin1, r.country].filter(Boolean).join(", "),
    city: r.name, district: r.admin2 || r.admin1 || "", division: r.admin1 || "", country: r.country || "",
    country_code: r.country_code || "", latitude: r.latitude, longitude: r.longitude, timezone: r.timezone || "UTC",
  }));
}

// ISO 3166 country codes; names are localised with Intl.DisplayNames.
export const COUNTRY_CODES = ("BD,SA,AE,QA,KW,OM,BH,MY,ID,SG,PK,IN,NP,LK,MV,TR,EG,MA,DZ,TN,LY,SD,JO,PS,LB,SY,IQ,IR,AF,YE," +
  "GB,IE,FR,DE,IT,ES,PT,NL,BE,CH,AT,SE,NO,DK,FI,PL,GR,RO,BA,AL,XK,RU,UA,KZ,UZ,TJ,KG,TM,AZ,US,CA,MX,BR,AR,AU,NZ,JP,KR,CN,HK,TH,PH,VN,MM,BN,NG,KE,ZA,ET,SO,TZ,UG,GH,SN,ML")
  .split(",");

export function countryName(code, locale = "en") {
  try { return new Intl.DisplayNames([locale], { type: "region" }).of(code) || code; } catch { return code; }
}
