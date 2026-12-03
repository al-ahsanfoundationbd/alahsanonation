import { Link } from "react-router-dom";
import { useBranding } from "../context/BrandingContext";
import {
  isPunctuationOnly,
  formatMissionContent,
} from "../utils/textFormatters";
import "../index.css";

const About = () => {
  const { settings } = useBranding();
  const about = settings.about || {};

  // 1. Title: cleanly fallback if title is empty or punctuation-only like ",,"
  const rawTitle = settings.overviewTitle;
  const title =
    !rawTitle || isPunctuationOnly(rawTitle)
      ? about.missionTitle || "আমাদের লক্ষ্য ও বৈশিষ্ট্য"
      : rawTitle;

  // 2. Button text & link
  const buttonText = settings.overviewButtonText || "নামাজের সময়সূচি দেখুন";
  const buttonLink = settings.overviewButtonLink || "/namaz";

  // 3. Text content: fallback from overview to about.missionText1 to default
  let rawText = settings.overview;
  if (!rawText || isPunctuationOnly(rawText)) {
    rawText = about.missionText1 || "";
  }
  if (!rawText || isPunctuationOnly(rawText) || rawText.includes("অসহায়দের খাদ্য ও শীতবস্ত্র")) {
    rawText =
      "আল-আহসান নামাজ পোর্টাল হলো একটি সমন্বিত ও নির্ভরযোগ্য ডিজিটাল ইসলামিক প্ল্যাটফর্ম, যার মূল লক্ষ্য মুসলিমদের দৈনন্দিন ইবাদত ও নামাজের সময়নিষ্ঠতা সহজতর করা।\n\n• নির্ভুল নামাজের সময়সূচি: জিপিএস ও ভৌগোলিক অবস্থানের ভিত্তিতে বাংলাদেশসহ সারা বিশ্বের যেকোনো প্রান্তের নামাজের সুনির্দিষ্ট সময় প্রদান।\n• আধুনিক টুলস ও ট্র্যাকার: কিবলা কম্পাস, মাসিক নামাজের ক্যালেন্ডার এবং ব্যক্তিগত নামাজ ট্র্যাকিং ও সাপ্তাহিক বিশ্লেষণ সুবিধা।\n• ওয়াক্তের রিমাইন্ডার ও নোটিফিকেশন: প্রতিটি ওয়াক্তের আগে পুশ নোটিফিকেশন ও ইমেইল অ্যালার্টের মাধ্যমে সময়মতো জামাত ও নামাজ আদায়ে সহায়তা করা।\n• ধর্মীয় জ্ঞান ও ক্যালেন্ডার: হিজরি তারিখ সমন্বয়, সেহরি ও ইফতারের সময়সূচি এবং ইসলামিক গুরুত্বপূর্ণ দিনসমূহের তথ্য।";
  }

  const { intro, items } = formatMissionContent(rawText);

  return (
    <div
      className="card my-12 bg-white/80 backdrop-blur-sm rounded-3xl p-6 sm:p-9 lg:p-12 border border-gray-100 shadow-sm transition-all duration-300"
      data-aos="fade-up"
    >
      <div className="flex flex-col gap-5 max-w-4xl mx-auto w-full">
        <div>
          <span className="inline-block px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-primary bg-primary/10 rounded-full mb-3">
            আমাদের লক্ষ্য ও পরিচিতি
          </span>
          <h2 className="text-3xl lg:text-4xl font-bold tracking-tight text-gray-900 leading-tight">
            {title}
          </h2>
        </div>

        {intro && (
          <p className="text-gray-700 leading-relaxed text-base lg:text-lg whitespace-pre-line bg-sky-50/40 p-4 sm:p-5 rounded-2xl border border-sky-100/60">
            {intro}
          </p>
        )}

        {items.length > 0 && (
          <div className="grid gap-3.5 my-2">
            {items.map((item, idx) => (
              <div
                key={idx}
                className="flex items-start gap-3.5 p-3.5 sm:p-4 rounded-xl bg-gray-50/70 border border-gray-100/80 transition-all hover:bg-sky-50/50 hover:border-sky-100"
              >
                <span className="mt-1.5 h-2.5 w-2.5 rounded-full bg-primary shrink-0 ring-4 ring-primary/20" />
                <p className="text-gray-700 text-sm sm:text-base leading-relaxed">
                  {item.title && (
                    <strong className="text-gray-900 font-semibold">
                      {item.title}:{" "}
                    </strong>
                  )}
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        )}

        <div className="card-actions pt-3">
          <Link
            to={buttonLink}
            className="btn bg-gradient-to-r from-[#1da1f2] to-[#0e71c8] text-white hover:opacity-90 shadow-md border-none px-8 text-base font-medium rounded-xl"
          >
            {buttonText}
          </Link>
        </div>
      </div>
    </div>
  );
};

export default About;
