import AOS from "aos";
import "aos/dist/aos.css";
import { useContext, useEffect } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import Footer from "../components/Footer";
import { AuthContext } from "../context/AuthProvider";
import Navbar from "../components/Navbar";

const MainLayout = () => {
  const { pendingRecovery } = useContext(AuthContext);
  const navigate = useNavigate();
  const { pathname } = useLocation();

  // After a password-reset email link, send the user to set a new password.
  useEffect(() => {
    if (pendingRecovery && pathname !== "/forgot-password") {
      navigate("/forgot-password");
    }
  }, [pendingRecovery, pathname, navigate]);

  useEffect(() => {
    AOS.init({
      duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 800,
      easing: "ease-out-cubic",
      once: false,
      offset: 60,
    });
  }, []);

  useEffect(() => {
    const content = document.querySelector(".bg-gray-50");
    if (!content) return undefined;
    let frame;
    const refreshReveals = () => {
      content.querySelectorAll("h1, h2, h3, p, li").forEach((element) => {
        if (!element.hasAttribute("data-aos") && !element.closest("[data-aos]")) {
          element.setAttribute("data-aos", "fade-up");
          element.setAttribute("data-aos-duration", "800");
        }
      });
      AOS.refreshHard();
    };
    refreshReveals();
    const observer = new MutationObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(refreshReveals);
    });
    observer.observe(content, { childList: true, subtree: true });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [pathname]);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <nav className="w-11/12 mx-auto py-2">
        <Navbar />
      </nav>
      <main className="flex-1 bg-gray-50 py-5">
        <div className="w-11/12 mx-auto max-w-6xl">
          <Outlet />
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default MainLayout;
