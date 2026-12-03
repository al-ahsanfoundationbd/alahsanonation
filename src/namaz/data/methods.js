// Mirrors supabase seed `prayer_calculation_methods`; used when the database is unreachable.
export const FALLBACK_METHODS = [
  ["Karachi", "University of Islamic Sciences, Karachi", "ইউনিভার্সিটি অব ইসলামিক সায়েন্সেস, করাচি", 18, 18],
  ["MuslimWorldLeague", "Muslim World League", "মুসলিম ওয়ার্ল্ড লীগ", 18, 17],
  ["Egyptian", "Egyptian General Authority of Survey", "মিশরীয় জেনারেল অথরিটি", 19.5, 17.5],
  ["UmmAlQura", "Umm al-Qura, Makkah", "উম্মুল কুরা, মক্কা", 18.5, null],
  ["Dubai", "Dubai", "দুবাই", 18.2, 18.2],
  ["Qatar", "Qatar", "কাতার", 18, null],
  ["Kuwait", "Kuwait", "কুয়েত", 18, 17.5],
  ["MoonsightingCommittee", "Moonsighting Committee", "মুনসাইটিং কমিটি", 18, 18],
  ["NorthAmerica", "ISNA (North America)", "ইসনা (উত্তর আমেরিকা)", 15, 15],
  ["Singapore", "Singapore / Malaysia", "সিঙ্গাপুর / মালয়েশিয়া", 20, 18],
  ["Turkey", "Diyanet, Turkey", "দিয়ানেত, তুরস্ক", 18, 17],
  ["Tehran", "Institute of Geophysics, Tehran", "তেহরান", 17.7, 14],
  ["Custom", "Custom angles", "নিজস্ব কোণ", null, null],
].map(([code, name_en, name_bn, fajr_angle, isha_angle]) => ({ code, name_en, name_bn, fajr_angle, isha_angle, is_active: true }));
