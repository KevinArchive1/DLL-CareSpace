import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { bookingApi } from "../../api/client";
import AppointmentCard from "../../components/AppointmentCard";
import NotificationsPanel from "../../components/NotificationsPanel";
import { useAuth } from "../../context/AuthContext";
import ui from "../../styles/ui.module.css";
import { campusToday, formatDateTime } from "../../utils/format";
import dashboard from "../dashboard/Dashboard.module.css";

export default function ConsultantDashboard() {
  const { user } = useAuth();
  const [appointments, setAppointments] = useState([]);
  const [blocks, setBlocks] = useState([]);
  const [date, setDate] = useState(campusToday());
  const [fullDay, setFullDay] = useState(true);
  const [startTime, setStartTime] = useState("13:00");
  const [endTime, setEndTime] = useState("15:00");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const load = useCallback(async () => {
    try {
      const [appts, unavailability] = await Promise.all([
        bookingApi.getAppointments(),
        bookingApi.getUnavailability(),
      ]);
      setAppointments(appts);
      setBlocks(unavailability);
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleAction = async (id, action) => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await bookingApi.action(id, action);
      setMessage("Appointment updated.");
      await load();
      setRefreshKey((prev) => prev + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleAddBlock = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const result = await bookingApi.createUnavailability({
        date,
        start_time: fullDay ? null : startTime,
        end_time: fullDay ? null : endTime,
      });
      const cancelled = result?.cancelled_appointments || 0;
      setMessage(
        cancelled > 0
          ? `Time blocked. ${cancelled} conflicting appointment(s) were auto-cancelled and students were notified.`
          : "Unavailability saved."
      );
      await load();
      setRefreshKey((prev) => prev + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteBlock = async (id) => {
    setBusy(true);
    setError("");
    try {
      await bookingApi.deleteUnavailability(id);
      setMessage("Unavailability removed. Previously cancelled appointments stay cancelled.");
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const pending = appointments.filter((a) => a.status === "pending");
  const upcoming = appointments.filter((a) => a.status === "confirmed");
  const history = appointments.filter((a) => a.status === "cancelled" || a.status === "completed");

  return (
    <div>
      <div className={dashboard.pageHead}>
        <div>
          <h1 className={dashboard.pageTitle}>Welcome, {user?.display_name || user?.username}</h1>
          <p className={dashboard.pageLead}>
            Review appointment requests, manage your unavailable times, and chat with students.
          </p>
        </div>
        <Link to="/" className={`${ui.btn} ${ui.btnSecondary}`}>Public Site</Link>
      </div>

      {error && <div className={ui.alertError} role="alert">{error}</div>}
      {message && <div className={ui.alertSuccess} role="status">{message}</div>}

      <div className={dashboard.grid}>
        <div className={dashboard.mainColumn}>
          <section className={`${ui.card} ${dashboard.sectionCard}`}>
            <h2 className={dashboard.sectionTitle}>Pending Requests ({pending.length})</h2>
            {pending.length === 0 ? (
              <p className={ui.empty}>No pending requests.</p>
            ) : (
              <div className={dashboard.appointmentList}>
                {pending.map((appointment) => (
                  <AppointmentCard
                    key={appointment.id}
                    appointment={appointment}
                    role="consultant"
                    onAction={handleAction}
                    busy={busy}
                  />
                ))}
              </div>
            )}
          </section>

          <section className={`${ui.card} ${dashboard.sectionCard}`}>
            <h2 className={dashboard.sectionTitle}>Confirmed Appointments ({upcoming.length})</h2>
            {upcoming.length === 0 ? (
              <p className={ui.empty}>No confirmed appointments.</p>
            ) : (
              <div className={dashboard.appointmentList}>
                {upcoming.map((appointment) => (
                  <AppointmentCard
                    key={appointment.id}
                    appointment={appointment}
                    role="consultant"
                    onAction={handleAction}
                    busy={busy}
                  />
                ))}
              </div>
            )}
          </section>

          {history.length > 0 && (
            <section className={`${ui.card} ${dashboard.sectionCard}`}>
              <h2 className={dashboard.sectionTitle}>History</h2>
              <div className={dashboard.appointmentList}>
                {history.map((appointment) => (
                  <AppointmentCard
                    key={appointment.id}
                    appointment={appointment}
                    role="consultant"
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

          <section className={`${ui.card} ${dashboard.sectionCard}`}>
            <h2 className={dashboard.sectionTitle}>Set Unavailability</h2>
            <form onSubmit={handleAddBlock}>
              <div className={dashboard.formGrid}>
                <div className={ui.field}>
                  <label className={ui.label} htmlFor="block-date">Date</label>
                  <input
                    id="block-date"
                    type="date"
                    className={ui.input}
                    value={date}
                    min={campusToday()}
                    onChange={(e) => setDate(e.target.value)}
                    required
                  />
                </div>
                <div className={ui.field}>
                  <label className={ui.label} htmlFor="block-start">Start time</label>
                  <input
                    id="block-start"
                    type="time"
                    className={ui.input}
                    value={startTime}
                    disabled={fullDay}
                    onChange={(e) => setStartTime(e.target.value)}
                    required={!fullDay}
                  />
                </div>
                <div className={ui.field}>
                  <label className={ui.label} htmlFor="block-end">End time</label>
                  <input
                    id="block-end"
                    type="time"
                    className={ui.input}
                    value={endTime}
                    disabled={fullDay}
                    onChange={(e) => setEndTime(e.target.value)}
                    required={!fullDay}
                  />
                </div>
              </div>
              <label className={dashboard.checkboxRow}>
                <input
                  type="checkbox"
                  checked={fullDay}
                  onChange={(e) => setFullDay(e.target.checked)}
                />
                Whole day unavailable
              </label>
              <p className={ui.muted}>
                Blocking a time with existing appointments automatically cancels them and
                notifies the affected students.
              </p>
              <button
                type="submit"
                className={`${ui.btn} ${ui.btnPrimary} ${dashboard.smallBtn}`}
                disabled={busy}
              >
                Save Unavailability
              </button>
            </form>

            <h3 className={dashboard.subHeading}>Your Blocked Times</h3>
            {blocks.length === 0 ? (
              <p className={ui.empty}>No unavailable times set.</p>
            ) : (
              <ul className={dashboard.blockedList}>
                {blocks.map((block) => (
                  <li key={block.id} className={dashboard.blockedItem}>
                    <span>
                      {formatDateTime(`${block.date}T12:00:00+08:00`).split(",")[0]}
                      {block.start_time
                        ? ` · ${block.start_time.slice(0, 5)}–${block.end_time.slice(0, 5)}`
                        : " · Full day"}
                    </span>
                    <button
                      type="button"
                      className={`${ui.btn} ${ui.btnSecondary} ${dashboard.smallBtn}`}
                      disabled={busy}
                      onClick={() => handleDeleteBlock(block.id)}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
