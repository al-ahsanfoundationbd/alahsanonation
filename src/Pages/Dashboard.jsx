import { useContext } from "react";
import { Helmet } from "react-helmet";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { AuthContext } from "../context/AuthProvider";
import { useBranding } from "../context/BrandingContext";
import {
  FaFacebookF,
  FaInstagram,
  FaTwitter,
} from "react-icons/fa6";

const Dashboard = () => {
  const { user } = useContext(AuthContext);
  const { settings } = useBranding();
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <div className="container mx-auto py-8">
      <Helmet>
        <title>ড্যাশবোর্ড - {settings.siteName}</title>
      </Helmet>
      <h1 className="text-3xl font-bold text-center">
        স্বাগতম, {user?.displayName || "ব্যবহারকারী"}!
      </h1>
      <p className="text-center text-gray-600 mt-2 mb-8">
        এখানে আপনার প্রোফাইলের তথ্য ও নামাজ পোর্টালের ব্যক্তিগত সেবা দেখতে পারবেন।
      </p>

      {/* Profile Information */}
      <div className="max-w-md mx-auto bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="relative bg-gradient-to-r from-emerald-600 to-teal-700 h-32">
          <div className="absolute top-16 left-1/2 transform -translate-x-1/2">
            <img
              className="h-24 w-24 rounded-full object-cover border-4 border-white shadow"
              src={user?.photoURL || "/namaz-icon-192.png"}
              alt="ব্যবহারকারীর প্রোফাইল ছবি"
            />
          </div>
        </div>
        <div className="pt-16 pb-8 px-6 text-center">
          <h2 className="text-xl font-bold text-gray-900">{user?.displayName || "ব্যবহারকারী"}</h2>
          <p className="text-sm text-gray-500">{user?.email}</p>

          <div className="mt-4 flex justify-center space-x-3">
            <a href="#" className="p-2 rounded-full bg-gray-50 text-gray-600 hover:text-primary">
              <FaFacebookF />
            </a>
            <a href="#" className="p-2 rounded-full bg-gray-50 text-gray-600 hover:text-primary">
              <FaInstagram />
            </a>
            <a href="#" className="p-2 rounded-full bg-gray-50 text-gray-600 hover:text-primary">
              <FaTwitter />
            </a>
          </div>

          <p className="mt-4 text-gray-600 text-sm">
            নিয়মিত ৫ ওয়াক্ত নামাজ আদায়ের হিসাব রাখতে এবং ব্যক্তিগত স্ট্রিক বজায় রাখতে ট্র্যাকার ব্যবহার করুন।
          </p>

          <div className="mt-6 flex flex-col gap-2.5">
            <Link
              to="/namaz/tracker"
              className="btn bg-primary text-white border-none rounded-xl font-semibold shadow hover:opacity-90"
            >
              আমার নামাজ ট্র্যাকার খুলুন
            </Link>
            <Link
              to="/namaz"
              className="btn bg-gray-100 text-gray-800 border-none rounded-xl font-medium hover:bg-gray-200"
            >
              আজকের নামাজের সময়সূচি
            </Link>
            <button
              onClick={() =>
                navigate("/update-profile", {
                  state: { from: location.pathname },
                })
              }
              className="btn btn-ghost text-xs text-gray-500"
            >
              প্রোফাইল তথ্য হালনাগাদ
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
