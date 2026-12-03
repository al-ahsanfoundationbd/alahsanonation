import { useBranding } from "../context/BrandingContext";
import { Link } from "react-router-dom";

const HowItWorks = () => {
  const { settings } = useBranding();
  const how = settings.howItWorks || {};
  const steps = Array.isArray(how.steps) && how.steps.length > 0 ? how.steps : [
    { id: 1, stepNumber: "১", title: "অবস্থান নির্ধারণ", description: "জিপিএস অথবা শহরের নাম নির্বাচন করে আপনার সঠিক অবস্থান সেট করুন।" },
    { id: 2, stepNumber: "২", title: "নির্ভুল সময়সূচি", description: "ফজর, জোহর, আসর, মাগরিব ও এশার ওয়াক্ত এবং সাহরি-ইফতারের সময় জানুন।" },
    { id: 3, stepNumber: "৩", title: "কিবলা কম্পাস", description: "স্মার্ট কম্পাসের সাহায্যে তাৎক্ষণিকভাবে সঠিক কিবলার দিক ও দূরত্ব নির্ণয় করুন।" },
    { id: 4, stepNumber: "৪", title: "ট্র্যাকার ও রিমাইন্ডার", description: "প্রতি ওয়াক্তের আগে নোটিফিকেশন পান এবং ব্যক্তিগত ট্র্যাকিং সংরক্ষণ করুন।" },
  ];

  const divisionsList = typeof how.divisions === "string"
    ? how.divisions.split(",").map((d) => d.trim()).filter(Boolean)
    : (Array.isArray(how.divisions) ? how.divisions : ["ঢাকা", "চট্টগ্রাম", "সিলেট", "খুলনা", "রাজশাহী", "বরিশাল", "রংপুর", "ময়মনসিংহ"]);

  return (
    <div
      className="bg-white/80 backdrop-blur-sm my-16 rounded-3xl max-w-6xl mx-auto p-6 sm:p-9 border border-gray-100 shadow-sm"
      data-aos="fade-up"
    >
      {/* Heading */}
      <div className="text-center mb-10">
        <span className="inline-block px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-primary bg-primary/10 rounded-full mb-3">
          সহজ ব্যবহারের নির্দেশিকা
        </span>
        <h2 className="text-3xl md:text-4xl font-bold text-gray-900">
          {how.title || "পোর্টালের প্রধান বৈশিষ্ট্যসমূহ"}
        </h2>
      </div>

      {/* Steps Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
        {steps.map((step, idx) => (
          <div key={step.id || idx} className="p-6 bg-slate-50/80 rounded-2xl border border-gray-100 text-center hover:bg-sky-50/40 transition">
            <div className="w-12 h-12 mx-auto mb-4 rounded-xl bg-primary/10 text-primary font-bold text-xl flex items-center justify-center">
              {step.stepNumber || (idx + 1)}
            </div>
            <h3 className="text-lg font-bold text-gray-800 mb-2">
              {step.title}
            </h3>
            <p className="text-gray-600 text-sm leading-relaxed">
              {step.description}
            </p>
          </div>
        ))}
      </div>

      {/* Coverage & Quick Links */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
        <div className="bg-slate-50/80 p-6 rounded-2xl border border-gray-100 md:col-span-1">
          <h3 className="text-xl font-bold text-gray-800 mb-2">
            {how.divisionsTitle || "সমগ্র বাংলাদেশে সেবা"}
          </h3>
          <p className="text-gray-600 text-sm mb-4">
            {how.divisionsSubtitle || "দেশের সকল বিভাগ ও জেলায় সুনির্দিষ্ট স্থানীয় সময়সূচি:"}
          </p>
          <ul className="grid grid-cols-2 gap-2 text-gray-700 text-sm">
            {divisionsList.map((div, i) => (
              <li key={i} className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-primary shrink-0"></span>
                <span>{div}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-gradient-to-br from-emerald-600 to-teal-800 text-white p-6 sm:p-8 rounded-2xl shadow md:col-span-2 flex flex-col justify-between">
          <div>
            <span className="bg-white/20 text-white text-xs px-3 py-1 rounded-full uppercase tracking-wider font-semibold">
              ইসলামিক ফাউন্ডেশন সমন্বিত
            </span>
            <h3 className="text-2xl sm:text-3xl font-bold mt-3 mb-2">
              নির্ভুল সময়ের সাথে প্রতিদিনের ইবাদত হোক সহজ
            </h3>
            <p className="text-emerald-100 text-sm sm:text-base leading-relaxed max-w-xl">
              আজকের ৫ ওয়াক্ত নামাজের সময়সূচি, সাহরি ও ইফতারের সময়, দিকনির্দেশক কিবলা এবং ব্যক্তিগত নামাজ ট্র্যাকার — সবকিছু এক প্ল্যাটফর্মে।
            </p>
          </div>
          <div className="flex flex-wrap gap-3 mt-6">
            <Link
              to="/namaz"
              className="btn bg-white text-emerald-900 hover:bg-emerald-50 border-none font-semibold px-6 rounded-xl"
            >
              আজকের সময় দেখুন
            </Link>
            <Link
              to="/namaz/qibla"
              className="btn bg-emerald-700 text-white hover:bg-emerald-800 border-none font-semibold px-6 rounded-xl"
            >
              কিবলা নির্ণয় করুন
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default HowItWorks;
