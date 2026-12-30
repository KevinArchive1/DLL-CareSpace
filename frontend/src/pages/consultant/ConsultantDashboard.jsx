import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { authApi, bookingApi } from "../../api/client";
import AppointmentCard from "../../components/AppointmentCard";
import ConfirmDialog from "../../components/ConfirmDialog";
import CoursePicker from "../../components/CoursePicker";
import DeclineDialog from "../../components/DeclineDialog";
import Icon from "../../components/Icon";
import NotificationsPanel from "../../components/NotificationsPanel";
import Pagination from "../../components/Pagination";
import StateMessage from "../../components/StateMessage";
import { useAuth } from "../../context/AuthContext";
import { useNotifications } from "../../context/NotificationsContext";
import useLiveData from "../../hooks/useLiveData";
import usePagination from "../../hooks/usePagination";
import { COURSES } from "../../data/courses";
import ui from "../../styles/ui.module.css";
import {
  buildTimeSlots,
  campusToday,
  formatClock,
  formatDateTime,
} from "../../utils/format";
import dashboard from "../dashboard/Dashboard.module.css";

const CLOCK_CHOICES = buildTimeSlots("05:00", "22:00");

export default function ConsultantDashboard() {
  const { user } = useAuth();
  const { unreadMessages } = useNotifications();
  const [appointments, setAppointments] = useState([]);
  const [blocks, setBlocks] = useState([]);
  const [myCourses, setMyCourses] = useState(user?.consultation_courses || []);
  const [coursesSaved, setCoursesSaved] = useState(user?.consultation_courses || []);
  const [coursesError, setCoursesError] = useState("");
  const [date, setDate] = useState(campusToday());
  const [fullDay, setFullDay] = useState(true);
  const [startTime, setStartTime] = useState("13:00");
  const [endTime, setEndTime] = useState("15:00");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [declineTarget, setDeclineTarget] = useState(null);
  const [declineError, setDeclineError] = useState("");
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelError, setCancelError] = useState("");
  const [completeTarget, setCompleteTarget] = useState(null);
  const [completeError, setCompleteError] = useState("");
  const [blockTarget, setBlockTarget] = useState(null);
  const [blockError, setBlockError] = useState("");

  const load = useCallback(async (silent = false) => {
    try {
      const [appts, unavailability] = await Promise.all([
        bookingApi.getAppointments(),
        bookingApi.getUnavailability(),
      ]);
      setAppointments(appts);
      setBlocks(unavailability);
      if (!silent) setError("");
    } catch (err) {
      if (!silent) setError(err.message);
    }
  }, []);

  const { loading, reload } = useLiveData(load, 8000);

  const handleAction = async (id, action, payload) => {
    if (action === "reject" && !payload) {
      setError("");
      setMessage("");
      setDeclineError("");
      setDeclineTarget(appointments.find((item) => item.id === id) || { id });
      return;
    }
    if (action === "cancel" && !payload) {
      setError("");
      setMessage("");
      setCancelError("");
      setCancelTarget(appointments.find((item) => item.id === id) || { id });
      return;
    }
    if (action === "complete" && !payload) {
      setError("");
      setMessage("");
      setCompleteError("");
      setCompleteTarget(appointments.find((item) => item.id === id) || { id });
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await bookingApi.action(id, action, payload);
      setMessage("Appointment updated.");
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDecline = async ({ reason, note }) => {
    if (!declineTarget) return;
    setBusy(true);
    setDeclineError("");
    try {
      await bookingApi.action(declineTarget.id, "reject", { reason, note });
      setDeclineTarget(null);
      setMessage("Request declined. The student was told why.");
      await load();
    } catch (err) {
      setDeclineError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    if (!cancelTarget) return;
    setBusy(true);
    setCancelError("");
    try {
      await bookingApi.action(cancelTarget.id, "cancel");
      setCancelTarget(null);
      setMessage("Appointment cancelled. The student was notified.");
      await load();
    } catch (err) {
      setCancelError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleComplete = async () => {
    if (!completeTarget) return;
    setBusy(true);
    setCompleteError("");
    try {
      await bookingApi.action(completeTarget.id, "complete");
      setCompleteTarget(null);
      setMessage("Visit marked as completed.");
      await load();
    } catch (err) {
      setCompleteError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const coursesDirty =
    [...myCourses].sort().join() !== [...coursesSaved].sort().join();

  const toggleCourse = (code) => {
    setCoursesError("");
    setMyCourses((prev) =>
      prev.includes(code) ? prev.filter((item) => item !== code) : [...prev, code]
    );
  };

  const handleSaveCourses = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    setCoursesError("");
    setBusy(true);
    try {
      const sorted = [...myCourses].sort((a, b) => COURSES.indexOf(a) - COURSES.indexOf(b));
      const updated = await authApi.updateMe({ consultation_courses: sorted });
      setMyCourses(updated.consultation_courses || []);
      setCoursesSaved(updated.consultation_courses || []);
      setMessage("Your courses were saved.");
    } catch (err) {
      setCoursesError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleAddBlock = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!fullDay && startTime >= endTime) {
      setError("End time must be after start time.");
      return;
    }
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
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteBlock = async () => {
    if (!blockTarget) return;
    setBusy(true);
    setBlockError("");
    try {
      await bookingApi.deleteUnavailability(blockTarget.id);
      setBlockTarget(null);
      setMessage("Unavailability removed. Previously cancelled appointments stay cancelled.");
      await load();
    } catch (err) {
      setBlockError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const blockLabel = (block) => {
    if (!block) return "";
    const day = formatDateTime(`${block.date}T12:00:00+08:00`).split(",")[0];
    const time = block.start_time
      ? `${formatClock(block.start_time)} to ${formatClock(block.end_time)}`
      : "Whole day";
    return `${day} · ${time}`;
  };

  const pending = appointments.filter((a) => a.status === "pending");
  const upcoming = appointments.filter((a) => a.status === "confirmed");
  const completed = appointments.filter((a) => a.status === "completed");
  const history = appointments.filter((a) => a.status === "cancelled" || a.status === "completed");
  const pendingPager = usePagination(pending, 5);
  const upcomingPager = usePagination(upcoming, 5);
  const historyPager = usePagination(history, 5);
  const blocksPager = usePagination(blocks, 5);
  const initialError =
    !loading && Boolean(error) && appointments.length === 0 && blocks.length === 0;

  return (
    <div>
      <div className={dashboard.pageHead}>
        <div>
          <div className={dashboard.titleRow}>
            <h1 className={dashboard.pageTitle}>
              Welcome, {user?.display_name || user?.username}
            </h1>
            <span className={dashboard.rolePill}>Consultant</span>
          </div>
          <p className={dashboard.pageLead}>
            Review appointment requests, manage your unavailable times, and chat with students.
          </p>
        </div>
        <Link to="/" className={`${ui.btn} ${ui.btnSecondary}`}>Public Site</Link>
      </div>

      {error && !initialError && <div className={ui.alertError} role="alert">{error}</div>}
      {message && <div className={ui.alertSuccess} role="status">{message}</div>}

      {loading ? (
        <div className={ui.card}>
          <StateMessage kind="loading" title="Loading your dashboard..." />
        </div>
      ) : initialError ? (
        <div className={ui.card}>
          <StateMessage
            kind="error"
            title="We could not load your dashboard."
            hint={error}
            onRetry={reload}
          />
        </div>
      ) : (
        <>
      <div className={dashboard.stats}>
        <div className={`${dashboard.statCard} ${dashboard.statCream}`}>
          <span className={dashboard.statIcon}><Icon name="calendar" size={20} /></span>
          <div className={dashboard.statBody}>
            <span className={dashboard.statValue}>{pending.length}</span>
            <span className={dashboard.statLabel}>Pending requests</span>
            <span className={dashboard.statNote}>Need your answer</span>
          </div>
        </div>
        <div className={`${dashboard.statCard} ${dashboard.statSage}`}>
          <span className={dashboard.statIcon}><Icon name="chat" size={20} /></span>
          <div className={dashboard.statBody}>
            <span className={dashboard.statValue}>{upcoming.length}</span>
            <span className={dashboard.statLabel}>Confirmed visits</span>
            <span className={dashboard.statNote}>Chat is open</span>
          </div>
        </div>
        <div className={dashboard.statCard}>
          <span className={dashboard.statIcon}><Icon name="check" size={20} /></span>
          <div className={dashboard.statBody}>
            <span className={dashboard.statValue}>{completed.length}</span>
            <span className={dashboard.statLabel}>Completed visits</span>
            <span className={dashboard.statNote}>All time</span>
          </div>
        </div>
        <div className={`${dashboard.statCard} ${dashboard.statNavy}`}>
          <span className={dashboard.statIcon}><Icon name="shield" size={20} /></span>
          <div className={dashboard.statBody}>
            <span className={dashboard.statValue}>{blocks.length}</span>
            <span className={dashboard.statLabel}>Blocked times</span>
            <span className={dashboard.statNote}>Students cannot book</span>
          </div>
        </div>
      </div>

      <div className={dashboard.grid}>
        <div className={dashboard.mainColumn}>
          <section className={`${ui.card} ${dashboard.sectionCard}`}>
            <h2 className={dashboard.sectionTitle}>
              Pending Requests <span className={dashboard.countPill}>{pending.length}</span>
            </h2>
            {pending.length === 0 ? (
              <div className={dashboard.emptyState}>
                <Icon name="check" size={22} />
                <p>No pending requests. You are all caught up.</p>
              </div>
            ) : (
              <div className={dashboard.appointmentList}>
                {pendingPager.pageItems.map((appointment) => (
                  <AppointmentCard
                    key={appointment.id}
                    appointment={appointment}
                    role="consultant"
                    onAction={handleAction}
                    busy={busy}
                    unreadCount={unreadMessages[appointment.id] || 0}
                  />
                ))}
              </div>
            )}
            <Pagination
              label="Pending requests pagination"
              page={pendingPager.page}
              pageCount={pendingPager.pageCount}
              pageSize={pendingPager.pageSize}
              totalItems={pendingPager.totalItems}
              onPageChange={pendingPager.setPage}
            />
          </section>

          <section className={`${ui.card} ${dashboard.sectionCard}`}>
            <h2 className={dashboard.sectionTitle}>
              Confirmed Appointments <span className={dashboard.countPill}>{upcoming.length}</span>
            </h2>
            {upcoming.length === 0 ? (
              <div className={dashboard.emptyState}>
                <Icon name="calendar" size={22} />
                <p>No confirmed appointments yet.</p>
              </div>
            ) : (
              <div className={dashboard.appointmentList}>
                {upcomingPager.pageItems.map((appointment) => (
                  <AppointmentCard
                    key={appointment.id}
                    appointment={appointment}
                    role="consultant"
                    onAction={handleAction}
                    busy={busy}
                    unreadCount={unreadMessages[appointment.id] || 0}
                  />
                ))}
              </div>
            )}
            <Pagination
              label="Confirmed appointments pagination"
              page={upcomingPager.page}
              pageCount={upcomingPager.pageCount}
              pageSize={upcomingPager.pageSize}
              totalItems={upcomingPager.totalItems}
              onPageChange={upcomingPager.setPage}
            />
          </section>

          {history.length > 0 && (
            <section className={`${ui.card} ${dashboard.sectionCard}`}>
              <h2 className={dashboard.sectionTitle}>
                History <span className={dashboard.countPill}>{history.length}</span>
              </h2>
              <div className={dashboard.appointmentList}>
                {historyPager.pageItems.map((appointment) => (
                  <AppointmentCard
                    key={appointment.id}
                    appointment={appointment}
                    role="consultant"
                    onAction={handleAction}
                    busy={busy}
                    unreadCount={unreadMessages[appointment.id] || 0}
                  />
                ))}
              </div>
              <Pagination
                label="Appointment history pagination"
                page={historyPager.page}
                pageCount={historyPager.pageCount}
                pageSize={historyPager.pageSize}
                totalItems={historyPager.totalItems}
                onPageChange={historyPager.setPage}
              />
            </section>
          )}
        </div>

        <div className={dashboard.sideColumn}>
          <NotificationsPanel />

          <section className={`${ui.card} ${dashboard.sectionCard}`}>
            <h2 className={dashboard.sectionTitle}>My Courses</h2>
            <p className={ui.muted}>
              Pick the courses you can advise on. Students see these on the booking page,
              so they know who to choose.
            </p>
            <form onSubmit={handleSaveCourses}>
              <CoursePicker
                idPrefix="consultant-course"
                selected={myCourses}
                onToggle={toggleCourse}
                error={coursesError}
              />
              <div className={dashboard.saveRow}>
                <button
                  type="submit"
                  className={`${ui.btn} ${ui.btnPrimary} ${dashboard.smallBtn}`}
                  disabled={busy || !coursesDirty}
                >
                  {busy ? "Saving…" : "Save Courses"}
                </button>
              </div>
            </form>
          </section>

          <section className={`${ui.card} ${dashboard.sectionCard}`}>
            <h2 className={dashboard.sectionTitle}>Set Unavailability</h2>
            <p className={ui.muted}>
              Block a day or a time range. Students cannot book that time.
            </p>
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
                  <select
                    id="block-start"
                    className={ui.select}
                    value={startTime}
                    disabled={fullDay}
                    onChange={(e) => setStartTime(e.target.value)}
                    required={!fullDay}
                  >
                    {CLOCK_CHOICES.map((clock) => (
                      <option key={clock} value={clock}>{formatClock(clock)}</option>
                    ))}
                  </select>
                </div>
                <div className={ui.field}>
                  <label className={ui.label} htmlFor="block-end">End time</label>
                  <select
                    id="block-end"
                    className={ui.select}
                    value={endTime}
                    disabled={fullDay}
                    onChange={(e) => setEndTime(e.target.value)}
                    required={!fullDay}
                  >
                    {CLOCK_CHOICES.map((clock) => (
                      <option key={clock} value={clock}>{formatClock(clock)}</option>
                    ))}
                  </select>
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
                If an appointment already sits in that time, it is cancelled and the student is
                told.
              </p>
              <button
                type="submit"
                className={`${ui.btn} ${ui.btnPrimary} ${dashboard.smallBtn}`}
                disabled={busy}
              >
                Save Unavailability
              </button>
            </form>

            <h3 className={dashboard.subHeading}>
              Your Blocked Times <span className={dashboard.countPill}>{blocks.length}</span>
            </h3>
            {blocks.length === 0 ? (
              <div className={dashboard.emptyState}>
                <Icon name="shield" size={22} />
                <p>No unavailable times set.</p>
              </div>
            ) : (
              <ul className={dashboard.blockedList}>
                {blocksPager.pageItems.map((block) => (
                  <li key={block.id} className={dashboard.blockedItem}>
                    <span>
                      <strong>
                        {formatDateTime(`${block.date}T12:00:00+08:00`).split(",")[0]}
                      </strong>
                      <span className={dashboard.blockedTime}>
                        {block.start_time
                          ? `${formatClock(block.start_time)} to ${formatClock(block.end_time)}`
                          : "Whole day"}
                      </span>
                    </span>
                    <button
                      type="button"
                      className={`${ui.btn} ${ui.btnSecondary} ${dashboard.smallBtn}`}
                      disabled={busy}
                      onClick={() => {
                        setError("");
                        setMessage("");
                        setBlockError("");
                        setBlockTarget(block);
                      }}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <Pagination
              label="Blocked times pagination"
              page={blocksPager.page}
              pageCount={blocksPager.pageCount}
              pageSize={blocksPager.pageSize}
              totalItems={blocksPager.totalItems}
              onPageChange={blocksPager.setPage}
            />
          </section>
        </div>
      </div>
        </>
      )}

      {declineTarget && (
        <DeclineDialog
          appointment={declineTarget}
          busy={busy}
          error={declineError}
          onClose={() => setDeclineTarget(null)}
          onConfirm={handleDecline}
        />
      )}

      {completeTarget && (
        <ConfirmDialog
          eyebrow="Mark visit completed"
          title="Mark this visit as completed?"
          lead={`${completeTarget.student_name ? `${completeTarget.student_name} · ` : ""}${formatDateTime(
            completeTarget.visit_at
          )}`}
          hint="The visit moves to History. You cannot undo this."
          confirmLabel="Mark completed"
          busyLabel="Saving…"
          closeLabel="Not yet"
          tone="primary"
          busy={busy}
          error={completeError}
          onClose={() => setCompleteTarget(null)}
          onConfirm={handleComplete}
        />
      )}

      {blockTarget && (
        <ConfirmDialog
          eyebrow="Remove blocked time"
          title="Remove this blocked time?"
          lead={blockLabel(blockTarget)}
          hint="Students can book this time again. Appointments that were cancelled stay cancelled."
          confirmLabel="Remove block"
          busyLabel="Removing…"
          closeLabel="Keep it"
          busy={busy}
          error={blockError}
          onClose={() => setBlockTarget(null)}
          onConfirm={handleDeleteBlock}
        />
      )}

      {cancelTarget && (
        <ConfirmDialog
          eyebrow="Cancel appointment"
          title="Cancel this appointment?"
          lead={`${cancelTarget.student_name ? `${cancelTarget.student_name} · ` : ""}${formatDateTime(
            cancelTarget.visit_at
          )}`}
          hint="The student gets a notification and the time becomes free to book again."
          confirmLabel="Cancel appointment"
          busyLabel="Cancelling…"
          closeLabel="Keep it"
          busy={busy}
          error={cancelError}
          onClose={() => setCancelTarget(null)}
          onConfirm={handleCancel}
        />
      )}
    </div>
  );
}
