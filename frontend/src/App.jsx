import { BrowserRouter, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import DashboardLayout from "./components/DashboardLayout";
import Layout from "./components/Layout";
import { AuthProvider, useAuth } from "./context/AuthContext";
import AdminDashboard from "./pages/admin/AdminDashboard";
import LoginPage from "./pages/auth/LoginPage";
import RegisterPage from "./pages/auth/RegisterPage";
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

function PublicSite() {
  const { user } = useAuth();
  const navigate = useNavigate();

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
    <Layout>
      <HomePage onOpenBooking={openBooking} />
    </Layout>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<PublicSite />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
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
    </BrowserRouter>
  );
}
