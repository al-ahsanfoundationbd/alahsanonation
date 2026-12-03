import { createBrowserRouter, Navigate } from "react-router-dom";
import MainLayout from "../layouts/MainLayout";
import AboutUs from "../Pages/AboutUs";
import Contact from "../Pages/Contact";
import Dashboard from "../Pages/Dashboard";
import ForgotPassword from "../Pages/ForgotPassword";
import Home from "../Pages/Home";
import Login from "../Pages/Login";
import NotFound from "../Pages/NotFound";
import Profile from "../Pages/Profile";
import Register from "../Pages/Register";
import UpdateProfile from "../Pages/UpdateProfile";
import PrivateRoute from "./PrivateRoute";
import AdminRoute from "./AdminRoute";
import AdminSettings from "../Pages/AdminSettings";
import { namazRoute } from "../namaz/routes";

const router = createBrowserRouter(
  [
    {
      path: "/",
      element: <MainLayout></MainLayout>,
      errorElement: <NotFound />,
      children: [
        {
          path: "/",
          element: <Home></Home>,
        },
        {
          path: "campaigns",
          element: <Navigate to="/namaz/calendar" replace />,
        },
        {
          path: "donate",
          element: <Navigate to="/namaz" replace />,
        },
        {
          path: "how-to-help",
          element: <Navigate to="/namaz" replace />,
        },
        {
          path: "details/:id",
          element: <Navigate to="/namaz" replace />,
        },
        {
          path: "about",
          element: <AboutUs />,
        },
        {
          path: "contact",
          element: <Contact />,
        },
        {
          path: "profile",
          element: (
            <PrivateRoute>
              <Profile />
            </PrivateRoute>
          ),
        },
        {
          path: "/admin",
          element: (
            <AdminRoute>
              <AdminSettings />
            </AdminRoute>
          ),
        },
        {
          path: "/dashboard",
          element: (
            <PrivateRoute>
              <Dashboard></Dashboard>
            </PrivateRoute>
          ),
        },
        {
          path: "/update-profile",
          element: (
            <PrivateRoute>
              <UpdateProfile></UpdateProfile>
            </PrivateRoute>
          ),
        },
        {
          path: "/login",
          element: <Login></Login>,
        },
        {
          path: "/forgot-password",
          element: <ForgotPassword></ForgotPassword>,
        },
        {
          path: "/register",
          element: <Register></Register>,
        },
        namazRoute,
      ],
    },
  ],
  {
    future: {
      v7_startTransition: true,
      v7_relativeSplatPath: true,
      v7_fetcherPersist: true,
      v7_normalizeFormMethod: true,
      v7_partialHydration: true,
      v7_skipActionErrorRevalidation: true,
    },
  }
);

export default router;
