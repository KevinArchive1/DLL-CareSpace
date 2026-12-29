import { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import DashboardLayout from "./components/DashboardLayout";
import Layout from "./components/Layout";
import PenguinCursor from "./components/PenguinCursor";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import AdminDashboard from "./pages/admin/AdminDashboard";
import ForgotPasswordPage from "./pages/auth/ForgotPasswordPage";
import LoginPage from "./pages/auth/LoginPage";
import ResetPasswordPage from "./pages/auth/ResetPasswordPage";
import RegisterPage from "./pages/auth/RegisterPage";
import StaffLoginPage from "./pages/auth/StaffLoginPage";
import ChangePasswordPage from "./pages/account/ChangePasswordPage";
import ChatPage from "./pages/chat/ChatPage";
import ConsultantDashboard from "./pages/consultant/ConsultantDashboard";
import HomePage from "./pages/public/HomePage";
import BookAppointmentPage from "./pages/student/BookAppointmentPage";
import StudentDashboard from "./pages/student/StudentDashboard";
import ui from "./styles/ui.module.css";

function ProtectedRoute({ roles, children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className={`${ui.container} ${ui.loading}`}>Loading...</div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/dashboard" replace />;
  return <DashboardLayout>{children}</DashboardLayout>;
}

function DashboardRouter() {
  const { user } = useAuth();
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
          <Routes>
            <Route path="/" element={<PublicSite />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/staff/login" element={<StaffLoginPage />} />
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
                  <BookAppointmentPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/account/password"
              element={
                <ProtectedRoute roles={["student", "consultant"]}>
                  <ChangePasswordPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/appointments/:id/chat"
              element={
                <ProtectedRoute roles={["student", "consultant"]}>
                  <ChatPage />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}
