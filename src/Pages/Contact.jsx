import { IoCallOutline, IoLocationOutline } from "react-icons/io5";
import { MdOutlineMarkEmailUnread } from "react-icons/md";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet";
import { useBranding } from "../context/BrandingContext";
import toast from "react-hot-toast";

const Contact = () => {
  const { settings } = useBranding();
  const contact = settings.contact || {};

  const handleSubmit = (e) => {
    e.preventDefault();
    toast.success(contact.successMessage || "আপনার বার্তা সফলভাবে গ্রহণ করা হয়েছে! ধন্যবাদ।");
    e.target.reset();
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Helmet><title>{contact.headerTitle || "যোগাযোগ"} - {settings.siteName}</title></Helmet>

      {/* Header Section */}
      <header className="bg-primary text-white py-10 rounded-2xl shadow-sm">
        <div className="container mx-auto px-4 text-center">
          <h1 className="text-3xl md:text-4xl font-bold">{contact.headerTitle || "যোগাযোগ"}</h1>
          <p className="mt-2 text-base md:text-lg text-blue-100">
            {contact.headerSubtitle || "আপনার প্রশ্ন বা মতামত জানাতে আমাদের সঙ্গে যোগাযোগ করুন।"}
          </p>
        </div>
      </header>

      {/* Contact Form Section */}
      <section className="container mx-auto px-4 py-10">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
          {/* Contact Form */}
          <div className="bg-white p-6 md:p-8 rounded-2xl shadow-sm border border-gray-100">
            <h2 className="text-2xl md:text-3xl font-semibold text-gray-800 mb-2">
              {contact.formTitle || "যোগাযোগ করুন"}
            </h2>
            <p className="text-gray-600 mb-6 text-sm md:text-base">
              {contact.formSubtitle || "নিচের ফর্মে আপনার বার্তা লিখুন, আমরা যোগাযোগ করার চেষ্টা করব।"}
            </p>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="name" className="block text-gray-700 font-medium mb-1 text-sm">
                  {contact.nameLabel || "পূর্ণ নাম"}
                </label>
                <input
                  type="text"
                  id="name"
                  placeholder={contact.namePlaceholder || "আপনার নাম"}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-primary"
                  required
                />
              </div>
              <div>
                <label htmlFor="email" className="block text-gray-700 font-medium mb-1 text-sm">
                  {contact.emailLabel || "ইমেইল ঠিকানা"}
                </label>
                <input
                  type="email"
                  id="email"
                  placeholder={contact.emailPlaceholder || "আপনার ইমেইল"}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-primary"
                  required
                />
              </div>
              <div>
                <label htmlFor="message" className="block text-gray-700 font-medium mb-1 text-sm">
                  {contact.messageLabel || "বার্তা"}
                </label>
                <textarea
                  id="message"
                  rows="4"
                  placeholder={contact.messagePlaceholder || "আপনার বার্তা"}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-primary"
                  required
                ></textarea>
              </div>
              <button
                type="submit"
                className="w-full bg-primary text-white px-4 py-3 rounded-lg hover:opacity-90 font-semibold shadow transition"
              >
                {contact.submitButtonText || "বার্তা পাঠান"}
              </button>
            </form>
          </div>

          {/* Contact Information */}
          <div className="bg-white p-6 md:p-8 rounded-2xl shadow-sm border border-gray-100 space-y-6">
            <div>
              <h2 className="text-2xl md:text-3xl font-semibold text-gray-800 mb-2">
                {contact.contactDetailsTitle || "যোগাযোগের তথ্য"}
              </h2>
              <p className="text-gray-600 text-sm md:text-base">
                {contact.contactDetailsSubtitle || "যেকোনো প্রয়োজনে আমাদের সঙ্গে সরাসরি যোগাযোগ করতে পারেন।"}
              </p>
            </div>

            <ul className="space-y-5">
              <li className="flex items-start gap-4">
                <div className="p-3 bg-blue-50 rounded-xl text-primary text-2xl">
                  <IoCallOutline />
                </div>
                <div>
                  <p className="text-xs text-gray-500 font-medium">{contact.helplineLabel || "হেল্পলাইন"}</p>
                  <p className="text-gray-800 font-semibold text-base">{contact.phone || "+৮৮০ ১৩১২৫১৫৬৪৩"}</p>
                </div>
              </li>
              <li className="flex items-start gap-4">
                <div className="p-3 bg-blue-50 rounded-xl text-primary text-2xl">
                  <MdOutlineMarkEmailUnread />
                </div>
                <div>
                  <p className="text-xs text-gray-500 font-medium">অফিসিয়াল ইমেইল</p>
                  <p className="text-gray-800 font-semibold text-base break-all">{contact.email || "alahsanfoundationbangladesh@gmail.com"}</p>
                </div>
              </li>
              <li className="flex items-start gap-4">
                <div className="p-3 bg-blue-50 rounded-xl text-primary text-2xl">
                  <IoLocationOutline />
                </div>
                <div>
                  <p className="text-xs text-gray-500 font-medium">ঠিকানা</p>
                  <p className="text-gray-800 font-semibold text-base">{contact.address || "বাংলাদেশ"}</p>
                </div>
              </li>
            </ul>

            <div className="p-4 bg-sky-50 rounded-xl border border-sky-100">
              <p className="text-xs font-semibold text-sky-900 mb-1">আমাদের ফাউন্ডেশনের ওয়েবসাইট</p>
              <a
                href="https://alahsanfoundation.site"
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-primary font-medium hover:underline inline-flex items-center gap-1"
              >
                https://alahsanfoundation.site
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Call to Action */}
      <section className="bg-primary text-white py-10 rounded-2xl container mx-auto px-4 text-center my-8 shadow-sm">
        <h2 className="text-3xl font-semibold">{contact.ctaTitle || "আজই নামাজ পোর্টালে যুক্ত হোন"}</h2>
        <p className="mt-2 text-lg text-blue-100">
          {contact.ctaSubtitle || "সময়মতো নামাজ আদায় ও ইবাদতের ধারাবাহিকতা রক্ষা করতে আমাদের বিভিন্ন সেবা ব্যবহার করুন।"}
        </p>
        <Link
          to={contact.ctaButtonLink || "/namaz"}
          className="btn mt-4 px-6 py-3 bg-white text-primary rounded-lg shadow hover:bg-gray-100 font-semibold"
        >
          {contact.ctaButtonText || "নামাজ পোর্টাল দেখুন"}
        </Link>
      </section>
    </div>
  );
};

export default Contact;
