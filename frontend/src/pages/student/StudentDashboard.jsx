import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { bookingApi } from "../../api/client";
import AppointmentCard from "../../components/AppointmentCard";
import NotificationsPanel from "../../components/NotificationsPanel";
import { useAuth } from "../../context/AuthContext";
import ui from "../../styles/ui.module.css";
import dashboard from "../dashboard/Dashboard.module.css";

export default function StudentDashboard() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [bookedNotice, setBookedNotice] = useState(Boolean(location.state?.booked));
  const [appointments, setAppointments] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const load = useCallback(async () => {
    try {
      setAppointments(await bookingApi.getAppointments());
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (location.state?.booked) {
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state, location.pathname, navigate]);

  const handleAction = async (id, action) => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await bookingApi.action(id, action);
      setMessage(action === "cancel" ? "Appointment cancelled." : "Updated.");
      await load();
      setRefreshKey((prev) => prev + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const active = appointments.filter((a) => a.status === "pending" || a.status === "confirmed");
  const past = appointments.filter((a) => a.status === "cancelled" || a.status === "completed");

  return (
    <div>
      <div className={dashboard.pageHead}>
        <div>
          <h1 className={dashboard.pageTitle}>Welcome, {user?.display_name || user?.username}</h1>
          <p className={dashboard.pageLead}>
            Request a visit with a consultant and chat with them once it is confirmed.
          </p>
        </div>
        <Link to="/book" className={`${ui.btn} ${ui.btnPrimary}`}>
          Request an Appointment
        </Link>
      </div>

      {error && <div className={ui.alertError} role="alert">{error}</div>}
      {(message || bookedNotice) && (
        <div className={ui.alertSuccess} role="status">
          {message || "Appointment requested. Your consultant will review it soon."}
        </div>
      )}

      <div className={dashboard.grid}>
        <div className={dashboard.mainColumn}>
          <section className={`${ui.card} ${dashboard.sectionCard}`}>
            <h2 className={dashboard.sectionTitle}>Upcoming &amp; Pending</h2>
            {active.length === 0 ? (
              <p className={ui.empty}>
                No upcoming appointments yet. <Link to="/book">Request one now</Link>.
              </p>
            ) : (
              <div className={dashboard.appointmentList}>
                {active.map((appointment) => (
                  <AppointmentCard
                    key={appointment.id}
                    appointment={appointment}
                    role="student"
                    onAction={handleAction}
                    busy={busy}
                  />
                ))}
              </div>
            )}
          </section>

          {past.length > 0 && (
            <section className={`${ui.card} ${dashboard.sectionCard}`}>
              <h2 className={dashboard.sectionTitle}>History</h2>
              <div className={dashboard.appointmentList}>
                {past.map((appointment) => (
                  <AppointmentCard
                    key={appointment.id}
                    appointment={appointment}
                    role="student"
                    onAction={handleAction}
                    busy={busy}
                  />
                ))}
              </div>
            </section>
          )}
        </div>

        <div className={dashboard.sideColumn}>
          <NotificationsPanel refreshKey={refreshKey} />
        </div>
      </div>
    </div>
  );
}
