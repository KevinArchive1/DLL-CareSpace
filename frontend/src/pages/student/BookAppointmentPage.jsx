import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { bookingApi } from "../../api/client";
import ui from "../../styles/ui.module.css";
import { campusDateAfter, campusToday, toCampusIso } from "../../utils/format";
import dashboard from "../dashboard/Dashboard.module.css";
import styles from "./BookAppointment.module.css";

function buildTimeOptions() {
  const options = [];
  for (let hour = 8; hour < 18; hour += 1) {
    for (const minute of [0, 30]) {
      options.push(`${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`);
    }
  }
  return options;
}

const TIME_OPTIONS = buildTimeOptions();

export default function BookAppointmentPage() {
  const navigate = useNavigate();
  const [consultants, setConsultants] = useState([]);
  const [consultantId, setConsultantId] = useState("");
  const [date, setDate] = useState(campusToday());
  const [time, setTime] = useState("");
  const [topic, setTopic] = useState("");
  const [availability, setAvailability] = useState({
    unavailable_dates: [],
    unavailable_ranges: [],
    booked_times: [],
  });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    bookingApi
      .getConsultants()
      .then((list) => {
        setConsultants(list);
        if (list.length > 0) setConsultantId(String(list[0].id));
      })
      .catch((err) => setError(err.message));
  }, []);

  const loadAvailability = useCallback(async () => {
    if (!consultantId || !date) return;
    try {
      const data = await bookingApi.getAvailability({
        consultant_id: consultantId,
        from: date,
        to: date,
      });
      setAvailability(data);
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }, [consultantId, date]);

  useEffect(() => {
    loadAvailability();
    setTime("");
  }, [loadAvailability]);

  const isSlotDisabled = useMemo(() => {
    const fullDay = availability.unavailable_dates.includes(date);
    const booked = new Set(
      availability.booked_times.map((iso) => new Date(iso).getTime())
    );
    return (slot) => {
      if (fullDay || !consultantId) return true;
      const range = availability.unavailable_ranges.find(
        (item) => item.date === date && item.start_time <= slot && slot < item.end_time
      );
      if (range) return true;
      const timestamp = new Date(toCampusIso(date, slot)).getTime();
      return booked.has(timestamp) || timestamp <= Date.now();
    };
  }, [availability, consultantId, date]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    if (!time) {
      setError("Please choose a time.");
      return;
    }
    setSubmitting(true);
    try {
      await bookingApi.createAppointment({
        consultant_id: Number(consultantId),
        visit_at: toCampusIso(date, time),
        topic: topic.trim(),
      });
      navigate("/dashboard", { state: { booked: true } });
    } catch (err) {
      setError(err.message);
      await loadAvailability();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div className={dashboard.pageHead}>
        <div>
          <h1 className={dashboard.pageTitle}>Request an Appointment</h1>
          <p className={dashboard.pageLead}>
            Choose a consultant, date, and preferred time to visit the office.
          </p>
        </div>
        <Link to="/dashboard" className={`${ui.btn} ${ui.btnSecondary}`}>
          Back to Dashboard
        </Link>
      </div>

      {error && <div className={ui.alertError} role="alert">{error}</div>}

      <div className={styles.layout}>
        <section className={`${ui.card} ${dashboard.sectionCard}`}>
          {consultants.length === 0 ? (
            <p className={ui.empty}>
              No active consultants are available yet. An administrator can add consultants
              from the admin dashboard.
            </p>
          ) : (
            <form className={styles.form} onSubmit={handleSubmit}>
              <div className={ui.field}>
                <label className={ui.label} htmlFor="book-consultant">Consultant</label>
                <select
                  id="book-consultant"
                  className={ui.select}
                  value={consultantId}
                  onChange={(e) => setConsultantId(e.target.value)}
                  required
                >
                  {consultants.map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.display_name}
                    </option>
                  ))}
                </select>
              </div>

              <div className={ui.field}>
                <label className={ui.label} htmlFor="book-date">Date</label>
                <input
                  id="book-date"
                  type="date"
                  className={ui.input}
                  value={date}
                  min={campusToday()}
                  max={campusDateAfter(60)}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>

              <div className={ui.field}>
                <span className={ui.label}>Preferred time</span>
                <div className={styles.timeGrid} role="group" aria-label="Preferred time">
                  {TIME_OPTIONS.map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      className={`${styles.timeSlot} ${time === slot ? styles.timeSlotSelected : ""}`}
                      disabled={isSlotDisabled(slot)}
                      aria-pressed={time === slot}
                      onClick={() => setTime(slot)}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
                <span className={ui.muted}>
                  Crossed-out times are unavailable or already booked.
                </span>
              </div>

              <div className={ui.field}>
                <label className={ui.label} htmlFor="book-topic">Topic (optional)</label>
                <textarea
                  id="book-topic"
                  className={ui.textarea}
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  maxLength={255}
                  placeholder="What would you like to talk about?"
                />
              </div>

              <button
                type="submit"
                className={`${ui.btn} ${ui.btnPrimary}`}
                disabled={submitting || !time}
              >
                {submitting ? "Sending request..." : "Request Appointment"}
              </button>
            </form>
          )}
        </section>

        <aside className={`${ui.card} ${styles.infoCard}`}>
          <h2 className={styles.infoTitle}>How it works</h2>
          <p className={styles.infoText}>
            Your appointment is a request until the consultant confirms it. You will receive a
            notification once they respond.
          </p>
          <ul className={styles.infoList}>
            <li>Pick an open date and preferred time.</li>
            <li>The consultant confirms or declines your request.</li>
            <li>Once confirmed, chat with your consultant about your visit.</li>
            <li>If the consultant blocks that time, you will be notified of the cancellation.</li>
          </ul>
        </aside>
      </div>
    </div>
  );
}
