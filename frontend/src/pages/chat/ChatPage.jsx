import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { bookingApi, chatApi } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import ui from "../../styles/ui.module.css";
import { formatDateTime, formatShortTime, statusBadgeClass, STATUS_LABELS } from "../../utils/format";
import dashboard from "../dashboard/Dashboard.module.css";
import styles from "./Chat.module.css";

const POLL_MS = 5000;

export default function ChatPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [appointment, setAppointment] = useState(null);
  const [messages, setMessages] = useState([]);
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);

  const load = useCallback(async () => {
    try {
      const [appointments, history] = await Promise.all([
        bookingApi.getAppointments(),
        chatApi.getMessages(id),
      ]);
      const found = appointments.find((item) => String(item.id) === String(id));
      setAppointment(found || null);
      setMessages(history);
      setError("");
      const incoming = history.some(
        (message) => message.sender !== user?.id && message.read_at === null
      );
      if (incoming) await chatApi.markRead(id);
    } catch (err) {
      setError(err.message || "Unable to open this conversation.");
    }
  }, [id, user?.id]);

  useEffect(() => {
    load();
    const timer = setInterval(load, POLL_MS);
    return () => clearInterval(timer);
  }, [load]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const canSend = appointment?.status === "confirmed";

  const handleSend = async (event) => {
    event.preventDefault();
    if (!canSend || !body.trim()) return;
    setSending(true);
    setError("");
    try {
      await chatApi.sendMessage(id, body.trim());
      setBody("");
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  const otherName =
    appointment && (user?.role === "student" ? appointment.consultant_name : appointment.student_name);

  return (
    <div>
      <div className={dashboard.pageHead}>
        <div>
          <h1 className={dashboard.pageTitle}>Appointment Chat</h1>
          <p className={dashboard.pageLead}>
            Private conversation between the student and their assigned consultant.
          </p>
        </div>
        <Link to="/dashboard" className={`${ui.btn} ${ui.btnSecondary}`}>
          Back to Dashboard
        </Link>
      </div>

      {error && <div className={ui.alertError} role="alert">{error}</div>}

      {appointment && (
        <div className={styles.chatLayout}>
          <section className={`${ui.card} ${styles.chatCard}`}>
            <div className={styles.chatHead}>
              <div>
                <h1>{otherName}</h1>
                <p>Visit: {formatDateTime(appointment.visit_at)}</p>
              </div>
              <span className={statusBadgeClass(appointment.status)}>
                {STATUS_LABELS[appointment.status] || appointment.status}
              </span>
            </div>

            <div className={styles.messages}>
              {messages.length === 0 ? (
                <p className={ui.empty}>
                  {canSend
                    ? "No messages yet. Say hello to start the conversation."
                    : "Messages will appear here once the appointment is confirmed."}
                </p>
              ) : (
                messages.map((message) => {
                  const mine = message.sender === user?.id;
                  return (
                    <div
                      key={message.id}
                      className={`${styles.bubbleRow} ${mine ? styles.bubbleRowMine : ""}`}
                    >
                      <div className={`${styles.bubble} ${mine ? styles.bubbleMine : ""}`}>
                        <div className={styles.bubbleMeta}>
                          <span>{mine ? "You" : message.sender_name}</span>
                          <span>{formatShortTime(message.created_at)}</span>
                        </div>
                        <p className={styles.bubbleBody}>{message.body}</p>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            {canSend ? (
              <form className={styles.composer} onSubmit={handleSend}>
                <input
                  className={ui.input}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Write a message..."
                  maxLength={2000}
                  aria-label="Message"
                  required
                />
                <button
                  type="submit"
                  className={`${ui.btn} ${ui.btnPrimary}`}
                  disabled={sending || !body.trim()}
                >
                  {sending ? "Sending..." : "Send"}
                </button>
              </form>
            ) : (
              <div className={styles.lockedBar}>
                {appointment.status === "pending"
                  ? "Chat opens once the consultant confirms this appointment."
                  : "This conversation is read-only because the appointment is " +
                    `${STATUS_LABELS[appointment.status] || appointment.status}.`}
              </div>
            )}
          </section>

          <aside className={`${ui.card} ${dashboard.sectionCard}`}>
            <h2 className={dashboard.sectionTitle}>Visit Details</h2>
            <div className={styles.detailsList}>
              <p>
                <strong>Student:</strong> {appointment.student_name}
              </p>
              <p>
                <strong>Consultant:</strong> {appointment.consultant_name}
              </p>
              <p>
                <strong>Visit time:</strong> {formatDateTime(appointment.visit_at)}
              </p>
              <p>
                <strong>Status:</strong> {STATUS_LABELS[appointment.status] || appointment.status}
              </p>
              {appointment.topic && (
                <p>
                  <strong>Topic:</strong> {appointment.topic}
                </p>
              )}
            </div>
            <p className={ui.muted}>
              History stays available for both participants after the visit ends.
            </p>
          </aside>
        </div>
      )}
    </div>
  );
}
