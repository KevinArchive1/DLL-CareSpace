import { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import ErrorBoundary from "./components/ErrorBoundary";
import DashboardLayout from "./components/DashboardLayout";
import Layout from "./components/Layout";
import PenguinCursor from "./components/PenguinCursor";
import PenguinMobile from "./components/PenguinMobile";
import StateMessage from "./components/StateMessage";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import AdminDashboard from "./pages/admin/AdminDashboard";
import ForgotPasswordPage from "./pages/auth/ForgotPasswordPage";
import LoginPage from "./pages/auth/LoginPage";
import ResetPasswordPage from "./pages/auth/ResetPasswordPage";
import RegisterPage from "./pages/auth/RegisterPage";
import StaffLoginPage from "./pages/auth/StaffLoginPage";
import AccountSettingsPage from "./pages/account/AccountSettingsPage";
import ChangePasswordPage from "./pages/account/ChangePasswordPage";
import ChatPage from "./pages/chat/ChatPage";
import ConsultantDashboard from "./pages/consultant/ConsultantDashboard";
import HomePage from "./pages/public/HomePage";
import BookAppointmentPage from "./pages/student/BookAppointmentPage";
import StudentDashboard from "./pages/student/StudentDashboard";
import ui from "./styles/ui.module.css";

const SITE_NAME = "DLL carespace";

/* Set the browser tab title for the current page. */
function usePageTitle(title) {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = title ? `${title} · ${SITE_NAME}` : SITE_NAME;
  }, [title, pathname]);
}

/* Route wrappers that give each page its own tab title. */
function HomeRoute() {
  usePageTitle("");
  return <PublicSite />;
}

function Titled({ title, children }) {
  usePageTitle(title);
  return children;
}

function ProtectedRoute({ roles, children }) {
  const { user, loading, sessionExpired } = useAuth();
  if (loading) {
    return (
      <div className={`${ui.container} ${ui.loading}`}>
        <StateMessage kind="loading" title="Loading..." />
      </div>
    );
  }
  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={sessionExpired ? { expired: true } : undefined}
      />
    );
  }
  if (roles && !roles.includes(user.role)) return <Navigate to="/dashboard" replace />;
  return <DashboardLayout>{children}</DashboardLayout>;
}

function DashboardRouter() {
  const { user } = useAuth();
  const title =
    user?.role === "consultant" ? "Consultant Dashboard"
      : user?.role === "admin" ? "Admin Dashboard"
        : "Student Dashboard";
  usePageTitle(title);
  if (user?.role === "consultant") return <ConsultantDashboard />;
  if (user?.role === "admin") return <AdminDashboard />;
  return <StudentDashboard />;
}

const PENGUIN_KEY = "dll-penguin-cursor";

/* The penguin is on by default, until the visitor turns it off. */
function readPenguinChoice() {
  try {
    return window.localStorage.getItem(PENGUIN_KEY) !== "off";
  } catch {
    return true;
  }
}

function PublicSite() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [penguinOn, setPenguinOn] = useState(readPenguinChoice);

  useEffect(() => {
    try {
      window.localStorage.setItem(PENGUIN_KEY, penguinOn ? "on" : "off");
    } catch {
      /* Private mode or a full store: the choice just will not be kept. */
    }
  }, [penguinOn]);

  const openBooking = () => {
    if (!user) {
      navigate("/login", { state: { from: "/book" } });
    } else if (user.role === "student") {
      navigate("/book");
    } else {
      navigate("/dashboard");
    }
  };

  return (
    <>
      <PenguinCursor enabled={penguinOn} />
      <PenguinMobile enabled={penguinOn} />
      <Layout penguinOn={penguinOn} onTogglePenguin={() => setPenguinOn((prev) => !prev)}>
        <HomePage onOpenBooking={openBooking} />
      </Layout>
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <ErrorBoundary>
            <Routes>
              <Route path="/" element={<HomeRoute />} />
              <Route path="/login" element={<Titled title="Sign In"><LoginPage /></Titled>} />
              <Route path="/register" element={<Titled title="Student Registration"><RegisterPage /></Titled>} />
              <Route path="/forgot-password" element={<Titled title="Forgot Password"><ForgotPasswordPage /></Titled>} />
              <Route path="/reset-password" element={<Titled title="Set a New Password"><ResetPasswordPage /></Titled>} />
              <Route path="/staff/login" element={<Titled title="Staff Sign In"><StaffLoginPage /></Titled>} />
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <DashboardRouter />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/book"
                element={
                  <ProtectedRoute roles={["student"]}>
                    <Titled title="Request an Appointment"><BookAppointmentPage /></Titled>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/account"
                element={
                  <ProtectedRoute roles={["student", "consultant"]}>
                    <Titled title="Account Settings"><AccountSettingsPage /></Titled>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/account/password"
                element={
                  <ProtectedRoute roles={["student", "consultant"]}>
                    <Titled title="Change Password"><ChangePasswordPage /></Titled>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/appointments/:id/chat"
                element={
                  <ProtectedRoute roles={["student", "consultant"]}>
                    <Titled title="Appointment Chat"><ChatPage /></Titled>
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </ErrorBoundary>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}
