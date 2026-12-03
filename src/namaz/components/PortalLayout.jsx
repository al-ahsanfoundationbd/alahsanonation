import { useEffect } from "react";
import { Helmet } from "react-helmet";
import { Link, NavLink, Outlet } from "react-router-dom";
import { FaBell, FaCalendarAlt, FaClock, FaCog, FaCompass, FaListUl, FaMoon, FaSun, FaUserShield, FaInbox } from "react-icons/fa";
import { useNamaz } from "../context/NamazContext";
import { LANGS } from "../i18n";
import { currentSubscription, pushSupported, registerServiceWorker, subscribePush } from "../lib/push";

const PortalLayout = () => {
  const { t, lang, setLang, dir, isDark, setTheme, user, isAdmin, unread, signOut, profile, supabase, platform } = useNamaz();
  const portalName = platform.branding?.[`portal_name_${lang}`] || t("portalName");

  // Installable PWA + keep this device's push subscription fresh (browsers rotate them).
  useEffect(() => {
    if (!pushSupported()) return;
    registerServiceWorker().then(async () => {
      if (!user || !supabase || Notification.permission !== "granted") return;
      if (await currentSubscription()) await subscribePush(supabase, user.id);
    }).catch(() => {});
  }, [user, supabase]);
  const tabs = [
    { to: "/namaz", end: true, label: t("navToday"), icon: <FaClock /> },
    { to: "/namaz/calendar", label: t("navCalendar"), icon: <FaCalendarAlt /> },
    { to: "/namaz/qibla", label: t("navQibla"), icon: <FaCompass /> },
    { to: "/namaz/tracker", label: t("navTracker"), icon: <FaListUl /> },
    { to: "/namaz/settings", label: t("navSettings"), icon: <FaCog /> },
    { to: "/namaz/notifications", label: t("navReminders"), icon: <FaBell /> },
  ];
  if (user) tabs.push({ to: "/namaz/inbox", label: t("navInbox"), icon: <FaInbox />, badge: unread });
  if (isAdmin) tabs.push({ to: "/namaz/admin", label: t("navAdmin"), icon: <FaUserShield /> });

  return (
    <div className={`namaz-portal ${isDark ? "namaz-dark" : ""}`} dir={dir} lang={lang}>
      <Helmet>
        <title>{portalName}</title>
        <link rel="manifest" href="/namaz-manifest.webmanifest" />
        <meta name="theme-color" content="#4A90E2" />
        <link rel="apple-touch-icon" href="/namaz-icon-192.png" />
      </Helmet>
      <div className="overflow-hidden rounded-3xl border border-gray-200 bg-white text-gray-800 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
        <header className="flex flex-wrap items-center justify-between gap-3 px-4 pt-5 sm:px-6">
          <div>
            <h1 className="text-2xl font-bold text-primary sm:text-3xl">{portalName}</h1>
            <p className="text-sm text-gray-600 dark:text-slate-300">{t("tagline")}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor="namaz-lang">{t("language")}</label>
            <select id="namaz-lang" value={lang} onChange={(e) => setLang(e.target.value)}
              className="select select-bordered select-sm bg-white dark:border-slate-600 dark:bg-slate-800">
              {LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
            </select>
            <button type="button" className="btn btn-ghost btn-sm btn-circle" onClick={() => setTheme(isDark ? "light" : "dark")}
              aria-label={isDark ? t("lightMode") : t("darkMode")} title={isDark ? t("lightMode") : t("darkMode")}>
              {isDark ? <FaSun className="text-[#C9A227]" /> : <FaMoon />}
            </button>
            {user ? (
              <div className="flex items-center gap-2">
                <Link to="/namaz/inbox" className="btn btn-ghost btn-sm btn-circle relative" aria-label={t("navInbox")}>
                  <FaBell />
                  {unread > 0 && <span className="absolute -right-1 -top-1 rounded-full bg-red-500 px-1.5 text-[10px] font-bold text-white">{unread > 99 ? "99+" : unread}</span>}
                </Link>
                <Link to="/namaz/profile" className="max-w-[10rem] truncate text-sm font-medium hover:text-primary">{profile?.full_name || user.email}</Link>
                <button type="button" onClick={signOut} className="text-sm text-red-600 hover:underline">{t("logout")}</button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link to="/namaz/login" className="rounded-lg px-3 py-1.5 text-sm text-cyan-900 hover:bg-blue-50 dark:text-blue-300 dark:hover:bg-slate-800">{t("login")}</Link>
                <Link to="/namaz/register" className="rounded-lg bg-blue-500 px-3 py-1.5 text-sm font-semibold text-white">{t("register")}</Link>
              </div>
            )}
          </div>
        </header>
        <nav aria-label={t("portalName")} className="mt-4 overflow-x-auto border-b border-gray-200 px-2 dark:border-slate-700 sm:px-4">
          <ul className="flex min-w-max gap-1 pb-3">
            {tabs.map((tab) => (
              <li key={tab.to}>
                <NavLink to={tab.to} end={tab.end}
                  className={({ isActive }) => `flex items-center gap-2 rounded-full px-4 py-2 text-sm transition ${isActive ? "bg-primary text-white shadow" : "text-gray-700 hover:bg-gray-100 dark:text-slate-200 dark:hover:bg-slate-800"}`}>
                  {tab.icon}<span>{tab.label}</span>
                  {tab.badge > 0 && <span className="rounded-full bg-red-500 px-1.5 text-[10px] font-bold text-white">{tab.badge}</span>}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <main className="space-y-6 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default PortalLayout;
