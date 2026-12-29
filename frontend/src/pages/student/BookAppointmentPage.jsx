import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { bookingApi } from "../../api/client";
import Icon from "../../components/Icon";
import useLiveData from "../../hooks/useLiveData";
import ui from "../../styles/ui.module.css";
import {
  buildTimeSlots,
  campusDateAfter,
  campusToday,
  DISPLAY_TIMEZONE,
  formatClock,
  toCampusIso,
} from "../../utils/format";
import dashboard from "../dashboard/Dashboard.module.css";
import styles from "./BookAppointment.module.css";

const DEFAULT_WINDOW = { open_time: "07:00", close_time: "17:00" };

export default function BookAppointmentPage() {
  const navigate = useNavigate();
  const [consultants, setConsultants] = useState([]);
  const [consultantId, setConsultantId] = useState("");
  const [date, setDate] = useState(campusToday());
  const [time, setTime] = useState("");
  const [topic, setTopic] = useState("");
  const [bookingWindow, setBookingWindow] = useState(DEFAULT_WINDOW);
  const [availability, setAvailability] = useState({
    unavailable_dates: [],
    unavailable_ranges: [],
    booked_times: [],
  });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadOptions = useCallback(async (silent = false) => {
    try {
      const list = await bookingApi.getConsultants();
      setConsultants(list);
      setConsultantId((prev) =>
        prev && list.some((person) => String(person.id) === prev)
          ? prev
          : list.length > 0
            ? String(list[0].id)
            : ""
      );
      if (!silent) setError("");
    } catch (err) {
      if (!silent) setError(err.message);
    }
    try {
      setBookingWindow(await bookingApi.getBookingWindow());
    } catch {
      /* Keep the default hours if the office hours cannot be loaded. */
    }
  }, []);

  useLiveData(loadOptions, 15000);

  const timeOptions = useMemo(
    () => buildTimeSlots(bookingWindow.open_time, bookingWindow.close_time),
    [bookingWindow]
  );

  const loadAvailability = useCallback(async (silent = false) => {
    if (!consultantId || !date) return;
    try {
      const data = await bookingApi.getAvailability({
        consultant_id: consultantId,
        from: date,
        to: date,
      });
      setAvailability(data);
      if (!silent) setError("");
    } catch (err) {
      if (!silent) setError(err.message);
    }
  }, [consultantId, date]);

  useLiveData(loadAvailability, 6000);

  useEffect(() => {
    setTime("");
  }, [consultantId, date]);

  const breakStart = bookingWindow.break_start
    ? String(bookingWindow.break_start).slice(0, 5)
    : "";
  const breakEnd = bookingWindow.break_end
    ? String(bookingWindow.break_end).slice(0, 5)
    : "";

  const isSlotDisabled = useMemo(() => {
    const fullDay = availability.unavailable_dates.includes(date);
    const booked = new Set(
      availability.booked_times.map((iso) => new Date(iso).getTime())
    );
    return (slot) => {
      if (fullDay || !consultantId) return true;
      if (breakStart && breakEnd && slot >= breakStart && slot < breakEnd) return true;
      const range = availability.unavailable_ranges.find(
        (item) => item.date === date && item.start_time <= slot && slot < item.end_time
      );
      if (range) return true;
      const timestamp = new Date(toCampusIso(date, slot)).getTime();
      return booked.has(timestamp) || timestamp <= Date.now();
    };
  }, [availability, consultantId, date, breakStart, breakEnd]);

  const disabledSlots = useMemo(
    () => new Set(timeOptions.filter((slot) => isSlotDisabled(slot))),
    [timeOptions, isSlotDisabled]
  );
  const openCount = timeOptions.length - disabledSlots.size;

  // If another student takes the chosen slot, clear it and show the update.
  useEffect(() => {
    if (time && isSlotDisabled(time)) setTime("");
  }, [time, isSlotDisabled]);

  const selectedConsultant = consultants.find(
    (person) => String(person.id) === consultantId
  );
  const initials = (selectedConsultant?.display_name || "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("");
  const dateLabel = date
    ? new Intl.DateTimeFormat(undefined, {
        timeZone: DISPLAY_TIMEZONE,
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
      }).format(new Date(toCampusIso(date, "12:00")))
    : "";

  const steps = [
    { label: "Consultant", done: Boolean(selectedConsultant) },
    { label: "Date", done: Boolean(date) },
    { label: "Time", done: Boolean(time) },
    { label: "Send request", done: false },
  ];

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
      <header className={styles.hero}>
        <span className={`${styles.heroGlow} ${styles.heroGlowOne}`} aria-hidden="true" />
        <span className={`${styles.heroGlow} ${styles.heroGlowTwo}`} aria-hidden="true" />
        <div className={styles.heroTop}>
          <div>
            <span className={styles.eyebrow}>
              <Icon name="sparkle" size={13} /> Appointment request
            </span>
            <h1 className={styles.heroTitle}>Request an Appointment</h1>
            <p className={styles.heroLead}>
              Choose a consultant, date, and preferred time to visit the office.
            </p>
            <div className={styles.heroChips}>
              <span className={styles.heroChip}>
                <Icon name="calendar" size={14} />
                Office hours {formatClock(bookingWindow.open_time)} to{" "}
                {formatClock(bookingWindow.close_time)}
              </span>
              <span className={styles.heroChip}>
                <Icon name="arrow-circle-right" size={14} />
                Book up to 60 days ahead
              </span>
              <span className={styles.heroChip}>
                <Icon name="chat" size={14} />
                Chat opens after confirmation
              </span>
            </div>
          </div>
          <Link to="/dashboard" className={`${ui.btn} ${ui.btnLight}`}>
            Back to Dashboard
          </Link>
        </div>
      </header>

      <ol className={styles.steps}>
        {steps.map((step, index) => (
          <li
            key={step.label}
            className={`${styles.step} ${step.done ? styles.stepDone : ""}`}
          >
            <span className={styles.stepNumber}>
              {step.done ? <Icon name="check" size={13} /> : index + 1}
            </span>
            <span className={styles.stepText}>{step.label}</span>
          </li>
        ))}
      </ol>

      {error && <div className={ui.alertError} role="alert">{error}</div>}

      <div className={styles.layout}>
        <section className={`${ui.card} ${dashboard.sectionCard} ${styles.formCard}`}>
          {consultants.length === 0 ? (
            <p className={ui.empty}>
              No active consultants are available yet. An administrator can add consultants
              from the admin dashboard.
            </p>
          ) : (
            <form className={styles.form} onSubmit={handleSubmit}>
              <div className={styles.formSection}>
                <div className={styles.sectionHead}>
                  <span className={`${styles.stepNumber} ${styles.stepNumberAccent}`}>1</span>
                  <h2 className={styles.sectionTitle}>Pick a consultant</h2>
                </div>

                <div className={styles.consultantCard}>
                  <span className={styles.avatar} aria-hidden="true">
                    {initials || <Icon name="user" size={18} />}
                  </span>
                  <span className={styles.avatarInfo}>
                    <strong>
                      {selectedConsultant?.display_name || "Choose a consultant"}
                    </strong>
                    <span className={styles.avatarNote}>DLL guidance consultant</span>
                  </span>
                </div>

                <div className={ui.field}>
                  <label className={ui.label} htmlFor="book-consultant">
                    Consultant
                  </label>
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
              </div>

              <div className={styles.formSection}>
                <div className={styles.sectionHead}>
                  <span className={`${styles.stepNumber} ${styles.stepNumberAccent}`}>2</span>
                  <h2 className={styles.sectionTitle}>Choose a date</h2>
                </div>

                <div className={ui.field}>
                  <label className={ui.label} htmlFor="book-date">
                    Date
                  </label>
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
                  <span className={ui.muted}>
                    You can book from today up to 60 days ahead.
                  </span>
                </div>
              </div>

              <div className={styles.formSection}>
                <div className={styles.sectionHead}>
                  <span className={`${styles.stepNumber} ${styles.stepNumberAccent}`}>3</span>
                  <h2 className={styles.sectionTitle}>Pick a time</h2>
                </div>

                <div className={styles.timeHead}>
                  <span className={ui.label}>Preferred time</span>
                  <span
                    className={`${styles.statusChip} ${
                      openCount > 0 ? styles.statusOpen : styles.statusClosed
                    }`}
                  >
                    {openCount > 0
                      ? `${openCount} open time${openCount === 1 ? "" : "s"}`
                      : "No open times"}
                  </span>
                </div>

                <div className={styles.timeGrid} role="group" aria-label="Preferred time">
                  {timeOptions.map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      className={`${styles.timeSlot} ${
                        time === slot ? styles.timeSlotSelected : ""
                      }`}
                      disabled={disabledSlots.has(slot)}
                      aria-pressed={time === slot}
                      onClick={() => setTime(slot)}
                    >
                      {formatClock(slot)}
                    </button>
                  ))}
                </div>

                <div className={styles.legend}>
                  <span>
                    <i className={`${styles.dot} ${styles.dotOpen}`} aria-hidden="true" />
                    Available
                  </span>
                  <span>
                    <i className={`${styles.dot} ${styles.dotBooked}`} aria-hidden="true" />
                    Booked or blocked
                  </span>
                  {breakStart && breakEnd && (
                    <span>
                      <i className={`${styles.dot} ${styles.dotBreak}`} aria-hidden="true" />
                      Lunch break {formatClock(breakStart)} to {formatClock(breakEnd)}
                    </span>
                  )}
                </div>
              </div>

              <div className={styles.formSection}>
                <div className={styles.sectionHead}>
                  <span className={`${styles.stepNumber} ${styles.stepNumberAccent}`}>4</span>
                  <h2 className={styles.sectionTitle}>Add a topic</h2>
                </div>

                <div className={ui.field}>
                  <label className={ui.label} htmlFor="book-topic">
                    Topic (optional)
                  </label>
                  <textarea
                    id="book-topic"
                    className={ui.textarea}
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    maxLength={255}
                    placeholder="What would you like to talk about?"
                  />
                </div>
              </div>

              <div className={styles.actions}>
                <button
                  type="submit"
                  className={`${ui.btn} ${ui.btnPrimary} ${styles.submitBtn}`}
                  disabled={submitting || !time}
                >
                  <Icon name="check" size={17} />
                  {submitting ? "Sending request..." : "Request Appointment"}
                </button>
                <span className={styles.actionsNote}>
                  The request stays pending until your consultant answers. You can cancel it
                  from your dashboard.
                </span>
              </div>
            </form>
          )}
        </section>

        <aside className={styles.side}>
          <section className={styles.summaryCard}>
            <div className={styles.summaryHead}>
              <Icon name="calendar" size={18} />
              Your request
            </div>
            <div className={styles.summaryBody}>
              <div className={styles.summaryRow}>
                <Icon
                  name="user"
                  size={16}
                  className={styles.summaryRowIcon}
                />
                <span className={styles.summaryLabel}>Consultant</span>
                <span className={styles.summaryValue}>
                  {selectedConsultant?.display_name || "Not chosen"}
                </span>
              </div>
              <div className={styles.summaryRow}>
                <Icon
                  name="calendar"
                  size={16}
                  className={styles.summaryRowIcon}
                />
                <span className={styles.summaryLabel}>Date</span>
                <span className={styles.summaryValue}>{dateLabel || "Not chosen"}</span>
              </div>
              <div className={styles.summaryRow}>
                <Icon
                  name="chat"
                  size={16}
                  className={styles.summaryRowIcon}
                />
                <span className={styles.summaryLabel}>Time</span>
                <span
                  className={`${styles.summaryValue} ${
                    time ? "" : styles.summaryEmpty
                  }`}
                >
                  {time ? formatClock(time) : "Not chosen"}
                </span>
              </div>
              <div className={styles.summaryRow}>
                <Icon
                  name="lightbulb"
                  size={16}
                  className={styles.summaryRowIcon}
                />
                <span className={styles.summaryLabel}>Topic</span>
                <span
                  className={`${styles.summaryValue} ${
                    topic.trim() ? "" : styles.summaryEmpty
                  }`}
                >
                  {topic.trim() || "Not added yet"}
                </span>
              </div>
            </div>
            <p className={styles.summaryFoot}>
              {time
                ? "Ready to send. Your consultant will confirm or decline this request."
                : "Pick a time to finish your request."}
            </p>
          </section>

          <section className={styles.hoursCard}>
            <h2 className={styles.hoursTitle}>
              <Icon name="calendar" size={16} /> Office hours
            </h2>
            <p className={styles.hoursRange}>
              {formatClock(bookingWindow.open_time)} to{" "}
              {formatClock(bookingWindow.close_time)}
            </p>
            <div className={styles.hoursChips}>
              <span className={styles.hoursChip}>Every 30 minutes</span>
              {breakStart && breakEnd && (
                <span className={styles.hoursChip}>
                  Lunch break {formatClock(breakStart)} to {formatClock(breakEnd)}
                </span>
              )}
            </div>
          </section>

          <section className={`${ui.card} ${styles.infoCard}`}>
            <h2 className={styles.infoTitle}>
              <Icon name="lightbulb" size={16} /> How it works
            </h2>
            <ol className={styles.infoList}>
              <li>Pick an open date and preferred time.</li>
              <li>The consultant confirms or declines your request.</li>
              <li>Once confirmed, chat with your consultant about your visit.</li>
              <li>If the consultant blocks that time, you will be notified of the cancellation.</li>
            </ol>
          </section>
        </aside>
      </div>
    </div>
  );
}
