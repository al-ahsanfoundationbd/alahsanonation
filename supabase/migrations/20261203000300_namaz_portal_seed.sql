-- =====================================================================
-- Al Ahsan Namaz Portal — reference data (idempotent, never overwrites edits)
-- =====================================================================

insert into public.prayer_calculation_methods (code, name_en, name_bn, fajr_angle, isha_angle, isha_interval_minutes, description, is_default, sort_order) values
  ('Karachi', 'University of Islamic Sciences, Karachi', 'ইউনিভার্সিটি অব ইসলামিক সায়েন্সেস, করাচি', 18, 18, null, 'Bangladesh, Pakistan, India — Islamic Foundation Bangladesh uses 18°/18°', true, 1),
  ('MuslimWorldLeague', 'Muslim World League', 'মুসলিম ওয়ার্ল্ড লীগ', 18, 17, null, 'Europe, Far East', false, 2),
  ('Egyptian', 'Egyptian General Authority of Survey', 'মিশরীয় জেনারেল অথরিটি', 19.5, 17.5, null, 'Africa, Middle East', false, 3),
  ('UmmAlQura', 'Umm al-Qura, Makkah', 'উম্মুল কুরা, মক্কা', 18.5, null, 90, 'Saudi Arabia', false, 4),
  ('Dubai', 'Dubai', 'দুবাই', 18.2, 18.2, null, 'UAE', false, 5),
  ('Qatar', 'Qatar', 'কাতার', 18, null, 90, 'Qatar', false, 6),
  ('Kuwait', 'Kuwait', 'কুয়েত', 18, 17.5, null, 'Kuwait', false, 7),
  ('MoonsightingCommittee', 'Moonsighting Committee', 'মুনসাইটিং কমিটি', 18, 18, null, 'Seasonal adjustments, North America & UK', false, 8),
  ('NorthAmerica', 'ISNA (North America)', 'ইসনা (উত্তর আমেরিকা)', 15, 15, null, 'North America', false, 9),
  ('Singapore', 'Singapore / Malaysia', 'সিঙ্গাপুর / মালয়েশিয়া', 20, 18, null, 'Singapore, Malaysia, Indonesia', false, 10),
  ('Turkey', 'Diyanet, Turkey', 'দিয়ানেত, তুরস্ক', 18, 17, null, 'Turkey', false, 11),
  ('Tehran', 'Institute of Geophysics, Tehran', 'তেহরান', 17.7, 14, null, 'Iran', false, 12),
  ('Custom', 'Custom angles', 'নিজস্ব কোণ', null, null, null, 'User-defined Fajr/Isha angles', false, 99)
on conflict (code) do nothing;

insert into public.notification_templates (template_key, language, title, body) values
  ('prayer_reminder', 'bn', '{{prayer}} নামাজের সময় হয়ে আসছে', '{{location}}-এ {{prayer}} শুরু {{time}}-এ ({{minutes}} মিনিট বাকি)।'),
  ('prayer_reminder', 'en', '{{prayer}} in {{minutes}} minutes', '{{prayer}} starts at {{time}} in {{location}}.'),
  ('prayer_now', 'bn', '{{prayer}} নামাজের সময় হয়েছে', '{{location}}-এ এখন {{prayer}}-এর ওয়াক্ত ({{time}})।'),
  ('prayer_now', 'en', 'It is time for {{prayer}}', '{{prayer}} time has begun in {{location}} ({{time}}).'),
  ('jumuah', 'bn', 'জুমার প্রস্তুতি', 'আজ জুমাবার। জুমার ওয়াক্ত শুরু {{time}}-এ। সময়মতো মসজিদে যাওয়ার প্রস্তুতি নিন।'),
  ('jumuah', 'en', 'Jumu''ah reminder', 'Today is Friday. Jumu''ah begins at {{time}}. Prepare to go to the masjid.'),
  ('sehri', 'bn', 'সাহরির সময় শেষ হচ্ছে', 'সাহরির শেষ সময় {{time}} ({{minutes}} মিনিট বাকি)।'),
  ('sehri', 'en', 'Sehri ends soon', 'Sehri ends at {{time}} ({{minutes}} minutes left).'),
  ('iftar', 'bn', 'ইফতারের সময় হয়ে আসছে', 'ইফতার {{time}}-এ ({{minutes}} মিনিট বাকি)।'),
  ('iftar', 'en', 'Iftar is near', 'Iftar is at {{time}} ({{minutes}} minutes left).'),
  ('announcement', 'bn', '{{title}}', '{{body}}'),
  ('announcement', 'en', '{{title}}', '{{body}}'),
  ('test', 'bn', 'পরীক্ষামূলক নোটিফিকেশন', 'আল আহসান নামাজ পোর্টাল থেকে এটি একটি পরীক্ষামূলক বার্তা।'),
  ('test', 'en', 'Test notification', 'This is a test message from Al Ahsan Namaz Portal.')
on conflict (template_key, language) do nothing;

insert into public.email_templates (template_key, language, subject, html_body, text_body)
select n.template_key, n.language, n.title,
  '<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:auto;padding:24px;border:1px solid #e5e7eb;border-radius:12px">'
  || '<h2 style="color:#4A90E2;margin:0 0 12px">' || n.title || '</h2><p style="font-size:16px;color:#333">' || n.body || '</p>'
  || '<p style="font-size:12px;color:#6b7280;margin-top:24px">আল আহসান নামাজ পোর্টাল · Al Ahsan Namaz Portal<br>'
  || '<a href="{{manage_url}}">নোটিফিকেশন সেটিংস / Notification settings</a></p></div>',
  n.body || E'\n\n{{manage_url}}'
from public.notification_templates n
on conflict (template_key, language) do nothing;

insert into public.platform_settings (key, value, is_public) values
  ('notifications_global', '{"paused":false,"email":true,"push":true,"in_app":true}', true),
  ('ramadan', '{"enabled":false,"start_date":null,"end_date":null}', true),
  ('branding', '{"portal_name_bn":"আল আহসান নামাজ পোর্টাল","portal_name_en":"Al Ahsan Namaz Portal","portal_name_ar":"بوابة الأحسن للصلاة","accent":"#C9A227"}', true),
  ('default_location', '{"label":"ঢাকা","city":"Dhaka","district":"Dhaka","division":"Dhaka","country":"Bangladesh","country_code":"BD","latitude":23.8103,"longitude":90.4125,"timezone":"Asia/Dhaka"}', true),
  ('default_calculation', '{"method_code":"Karachi","madhab":"hanafi","high_latitude_rule":"middle_of_the_night"}', true),
  ('scheduler', '{"lookahead_hours":6,"batch_size":200,"max_attempts":4}', false),
  ('security', '{"require_email_verification":true,"allow_signups":true}', false),
  ('backup', '{"provider":"Supabase managed backups","notes":"Daily backups on Pro plan; verify in Supabase dashboard > Database > Backups"}', false)
on conflict (key) do nothing;
