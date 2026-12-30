import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { bookingApi } from "../../api/client";
import AppointmentCard from "../../components/AppointmentCard";
import ConfirmDialog from "../../components/ConfirmDialog";
import NotificationsPanel from "../../components/NotificationsPanel";
import Pagination from "../../components/Pagination";
import StateMessage from "../../components/StateMessage";
import { useAuth } from "../../context/AuthContext";
import { useNotifications } from "../../context/NotificationsContext";
import useLiveData from "../../hooks/useLiveData";
import usePagination from "../../hooks/usePagination";
import ui from "../../styles/ui.module.css";
import { formatDateTime } from "../../utils/format";
import dashboard from "../dashboard/Dashboard.module.css";

export default function StudentDashboard() {
  const { user } = useAuth();
  const { unreadMessages } = useNotifications();
  const location = useLocation();
  const navigate = useNavigate();
  const bookedNotice = Boolean(location.state?.booked);
  const [appointments, setAppointments] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelError, setCancelError] = useState("");

  const load = useCallback(async (silent = false) => {
    try {
      setAppointments(await bookingApi.getAppointments());
      if (!silent) setError("");
    } catch (err) {
      if (!silent) setError(err.message);
    }
  }, []);

  const { loading, reload } = useLiveData(load, 8000);

  useEffect(() => {
    if (location.state?.booked) {
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state, location.pathname, navigate]);

  const handleAction = async (id, action) => {
    if (action === "cancel") {
      setError("");
      setMessage("");
      setCancelError("");
      setCancelReason("");
      setCancelTarget(appointments.find((item) => item.id === id) || { id });
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await bookingApi.action(id, action);
      setMessage("Updated.");
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    if (!cancelTarget) return;
    setBusy(true);
    setCancelError("");
    try {
      await bookingApi.action(cancelTarget.id, "cancel", {
        reason: cancelReason.trim(),
      });
      setCancelTarget(null);
      setCancelReason("");
      setMessage("Appointment cancelled.");
      await load();
    } catch (err) {
      setCancelError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const active = appointments.filter((a) => a.status === "pending" || a.status === "confirmed");
  const initialError = !loading && Boolean(error) && appointments.length === 0;
  const past = appointments.filter((a) => a.status === "cancelled" || a.status === "completed");
  const activePager = usePagination(active, 5);
  const pastPager = usePagination(past, 5);

  return (
    <div>
      <div className={dashboard.pageHead}>
        <div>
          <div className={dashboard.titleRow}>
            <h1 className={dashboard.pageTitle}>
              Welcome, {user?.display_name || user?.username}
            </h1>
            {user?.course && (
              <span className={dashboard.courseTag} title="Course">
                {user.course}
              </span>
            )}
          </div>
          <p className={dashboard.pageLead}>
            Request a visit with a consultant and chat with them once it is confirmed.
          </p>
        </div>
        <Link to="/book" className={`${ui.btn} ${ui.btnPrimary}`}>
          Request an Appointment
        </Link>
      </div>

      {error && !initialError && <div className={ui.alertError} role="alert">{error}</div>}
      {(message || bookedNotice) && (
        <div className={ui.alertSuccess} role="status">
          {message || "Appointment requested. Your consultant will review it soon."}
        </div>
      )}

      {loading ? (
        <div className={ui.card}>
          <StateMessage kind="loading" title="Loading your appointments..." />
        </div>
      ) : initialError ? (
        <div className={ui.card}>
          <StateMessage
            kind="error"
            title="We could not load your appointments."
            hint={error}
            onRetry={reload}
          />
        </div>
      ) : (
      <div className={dashboard.grid}>
        <div className={dashboard.mainColumn}>
          <section className={`${ui.card} ${dashboard.sectionCard}`}>
            <h2 className={dashboard.sectionTitle}>Upcoming &amp; Pending</h2>
            {active.length === 0 ? (
              <StateMessage
                icon="calendar"
                title="No upcoming appointments yet."
                hint={<> <Link to="/book">Request one now</Link>.</>}
              />
            ) : (
              <div className={dashboard.appointmentList}>
                {activePager.pageItems.map((appointment) => (
                  <AppointmentCard
                    key={appointment.id}
                    appointment={appointment}
                    role="student"
                    onAction={handleAction}
                    busy={busy}
                    unreadCount={unreadMessages[appointment.id] || 0}
                  />
                ))}
              </div>
            )}
            <Pagination
              label="Upcoming and pending appointments pagination"
              page={activePager.page}
              pageCount={activePager.pageCount}
              pageSize={activePager.pageSize}
              totalItems={activePager.totalItems}
              onPageChange={activePager.setPage}
            />
          </section>

          {past.length > 0 && (
            <section className={`${ui.card} ${dashboard.sectionCard}`}>
              <h2 className={dashboard.sectionTitle}>History</h2>
              <div className={dashboard.appointmentList}>
                {pastPager.pageItems.map((appointment) => (
                  <AppointmentCard
                    key={appointment.id}
                    appointment={appointment}
                    role="student"
                    onAction={handleAction}
                    busy={busy}
                    unreadCount={unreadMessages[appointment.id] || 0}
                  />
                ))}
              </div>
              <Pagination
                label="Appointment history pagination"
                page={pastPager.page}
                pageCount={pastPager.pageCount}
                pageSize={pastPager.pageSize}
                totalItems={pastPager.totalItems}
                onPageChange={pastPager.setPage}
              />
            </section>
          )}
        </div>

        <div className={dashboard.sideColumn}>
          <NotificationsPanel />
        </div>
      </div>
      )}

      {cancelTarget && (
        <ConfirmDialog
          eyebrow="Cancel request"
          title="Cancel this appointment?"
          lead={`${cancelTarget.consultant_name ? `${cancelTarget.consultant_name} · ` : ""}${formatDateTime(
            cancelTarget.visit_at
          )}`}
          hint="Your consultant gets a notification and the time becomes free to book again."
          confirmLabel="Cancel appointment"
          busyLabel="Cancelling…"
          closeLabel="Keep it"
          busy={busy}
          error={cancelError}
          onClose={() => setCancelTarget(null)}
          onConfirm={handleCancel}
        >
          <div className={ui.field}>
            <label className={ui.label} htmlFor="student-cancel-reason">
              Reason (optional)
            </label>
            <textarea
              id="student-cancel-reason"
              className={ui.textarea}
              rows={2}
              maxLength={200}
              value={cancelReason}
              onChange={(event) => setCancelReason(event.target.value)}
              placeholder="Tell your consultant why you need to cancel."
            />
          </div>
        </ConfirmDialog>
      )}
    </div>
  );
}
