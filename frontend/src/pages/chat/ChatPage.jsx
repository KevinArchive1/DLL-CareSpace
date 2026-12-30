import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { bookingApi, chatApi } from "../../api/client";
import ConfirmDialog from "../../components/ConfirmDialog";
import StateMessage from "../../components/StateMessage";
import { useAuth } from "../../context/AuthContext";
import { useNotifications } from "../../context/NotificationsContext";
import useLiveData from "../../hooks/useLiveData";
import ui from "../../styles/ui.module.css";
import { formatDateTime, formatShortTime, statusBadgeClass, STATUS_LABELS } from "../../utils/format";
import dashboard from "../dashboard/Dashboard.module.css";
import styles from "./Chat.module.css";

const POLL_MS = 3000;
const TYPING_PING_MS = 2500;

export default function ChatPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { refresh: refreshInbox } = useNotifications();
  const [appointment, setAppointment] = useState(null);
  const [messages, setMessages] = useState([]);
  const [partnerTyping, setPartnerTyping] = useState(false);
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [newIds, setNewIds] = useState(() => new Set());
  const [hasNewBelow, setHasNewBelow] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [action, setAction] = useState(null);
  const [actionReason, setActionReason] = useState("");
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const bottomRef = useRef(null);
  const messagesRef = useRef(null);
  const inputRef = useRef(null);
  const knownIdsRef = useRef(null);
  const nearBottomRef = useRef(true);
  const lastTypingPingRef = useRef(0);
  const scrollAfterRenderRef = useRef(false);

  // Starting a different conversation resets what counts as "new".
  useEffect(() => {
    knownIdsRef.current = null;
    nearBottomRef.current = true;
    setMessages([]);
    setNewIds(new Set());
    setHasNewBelow(false);
    setPartnerTyping(false);
    setAnnouncement("");
  }, [id]);

  const scrollToBottom = useCallback((behavior = "smooth") => {
    bottomRef.current?.scrollIntoView({ behavior });
    nearBottomRef.current = true;
    setHasNewBelow(false);
    setNewIds(new Set());
  }, []);

  // Scroll only after React has put the new message in the page.
  useEffect(() => {
    if (!scrollAfterRenderRef.current) return;
    scrollAfterRenderRef.current = false;
    scrollToBottom();
  }, [messages, scrollToBottom]);

  const load = useCallback(async (silent = false) => {
    try {
      const [appointments, chat] = await Promise.all([
        bookingApi.getAppointments(),
        chatApi.getMessages(id),
      ]);
      const found = appointments.find((item) => String(item.id) === String(id));
      const history = chat.results || [];
      setAppointment(found || null);
      setPartnerTyping(Boolean(chat.partner_typing));

      if (knownIdsRef.current === null) {
        // First load: everything is already read by the time you see it.
        knownIdsRef.current = new Set(history.map((item) => item.id));
        setMessages(history);
        window.requestAnimationFrame(() => scrollToBottom("auto"));
      } else {
        const fresh = history.filter(
          (item) => !knownIdsRef.current.has(item.id) && item.sender !== user?.id
        );
        fresh.forEach((item) => knownIdsRef.current.add(item.id));
        history.forEach((item) => knownIdsRef.current.add(item.id));
        if (fresh.length > 0) {
          setNewIds((prev) => new Set([...prev, ...fresh.map((item) => item.id)]));
          if (!nearBottomRef.current) setHasNewBelow(true);
          // Tell screen-reader users about new messages, even when they are scrolled up.
          const newest = fresh[fresh.length - 1];
          const words = newest.body.split(/\s+/);
          const short = words.length > 14 ? `${words.slice(0, 14).join(" ")}\u2026` : newest.body;
          setAnnouncement(
            `${fresh.length === 1 ? "New message" : `${fresh.length} new messages`} from ${
              newest.sender_name || "the other person"
            }: ${short}`
          );
        }
        setMessages(history);
      }

      if (!silent) setError("");
      const incoming = history.some(
        (item) => item.sender !== user?.id && item.read_at === null
      );
      if (incoming) {
        await chatApi.markRead(id);
        refreshInbox();
      }
    } catch (err) {
      if (!silent) setError(err.message || "Unable to open this conversation.");
    }
  }, [id, user?.id, refreshInbox, scrollToBottom]);

  const { loading, reload } = useLiveData(load, POLL_MS);

  const canSend = appointment?.status === "confirmed";
  const canChange =
    appointment && (appointment.status === "pending" || appointment.status === "confirmed");
  const canReschedule = canChange && user?.role === "student";

  const handleBodyChange = (event) => {
    const value = event.target.value;
    setBody(value);
    const now = Date.now();
    if (canSend && value.trim() && now - lastTypingPingRef.current > TYPING_PING_MS) {
      lastTypingPingRef.current = now;
      chatApi.sendTyping(id).catch(() => {
        /* The typing hint is optional. Ignore a failed ping. */
      });
    }
  };

  const handleScroll = () => {
    const el = messagesRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    nearBottomRef.current = nearBottom;
    if (nearBottom && (hasNewBelow || newIds.size > 0)) {
      setHasNewBelow(false);
      setNewIds(new Set());
    }
  };

  const handleSend = async (event) => {
    event.preventDefault();
    if (!canSend || !body.trim()) return;
    setSending(true);
    setError("");
    setMessage("");
    try {
      await chatApi.sendMessage(id, body.trim());
      setBody("");
      lastTypingPingRef.current = 0;
      // The list re-renders with the new message after this; the effect above scrolls then.
      scrollAfterRenderRef.current = true;
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  const openAction = (kind) => {
    setError("");
    setMessage("");
    setActionError("");
    setActionReason("");
    setAction(kind);
  };

  const handleConfirmAction = async () => {
    if (!appointment || !action) return;
    const kind = action;
    setActionBusy(true);
    setActionError("");
    try {
      await bookingApi.action(appointment.id, "cancel", {
        reason: kind === "cancel" ? actionReason.trim() : "",
      });
      setAction(null);
      setActionReason("");
      if (kind === "reschedule") {
        navigate("/book");
        return;
      }
      setMessage("Appointment cancelled. You can book a new time when you are ready.");
      await load();
      refreshInbox();
    } catch (err) {
      setActionError(err.message || "Unable to update this appointment.");
    } finally {
      setActionBusy(false);
    }
  };

  const otherName =
    appointment && (user?.role === "student" ? appointment.consultant_name : appointment.student_name);

  // Ready-made replies for the consultant. A click fills the box; it does not send.
  const suggestions = useMemo(() => {
    if (!appointment || user?.role !== "consultant") return [];
    const firstName = appointment.student_name.split(" ")[0];
    const when = formatDateTime(appointment.visit_at);
    const topic = appointment.topic ? ` about ${appointment.topic}` : "";
    return [
      `Hi ${firstName}. I am ready for our visit on ${when}${topic}.`,
      `What is your main question for our visit?`,
      `Please bring your notes and your latest draft.`,
      `Hello ${firstName}. I need to move our visit. I will send you a new time.`,
    ];
  }, [appointment, user?.role]);

  const useSuggestion = (text) => {
    setBody(text);
    inputRef.current?.focus();
  };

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

      {error && appointment && <div className={ui.alertError} role="alert">{error}</div>}
      {message && <div className={ui.alertSuccess} role="status">{message}</div>}
      <div className={ui.srOnly} role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      {loading ? (
        <div className={`${ui.card} ${dashboard.sectionCard}`}>
          <StateMessage kind="loading" title="Opening the conversation..." />
        </div>
      ) : !appointment ? (
        error ? (
          <StateMessage
            kind="error"
            title="We could not open this conversation."
            hint={error}
            onRetry={reload}
          />
        ) : (
          <StateMessage
            icon="chat"
            title="This conversation is not available."
            hint={<>Check that the appointment exists, or <Link to="/dashboard">go back to your dashboard</Link>.</>}
          />
        )
      ) : (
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

            <div className={styles.messagesWrap}>
              <div
                ref={messagesRef}
                className={styles.messages}
                onScroll={handleScroll}
                role="log"
                aria-label="Messages"
                tabIndex={0}
              >
                {messages.length === 0 ? (
                  <p className={ui.empty}>
                    {canSend
                      ? "No messages yet. Say hello to start the conversation."
                      : "Messages will appear here once the appointment is confirmed."}
                  </p>
                ) : (
                  messages.map((item) => {
                    const mine = item.sender === user?.id;
                    return (
                      <div
                        key={item.id}
                        className={`${styles.bubbleRow} ${mine ? styles.bubbleRowMine : ""}`}
                      >
                        <div className={`${styles.bubble} ${mine ? styles.bubbleMine : ""}`}>
                          <div className={styles.bubbleMeta}>
                            <span>
                              {mine ? "You" : item.sender_name}
                              {!mine && newIds.has(item.id) && (
                                <span className={styles.newTag}>
                                  New<span className={ui.srOnly}> message</span>
                                </span>
                              )}
                            </span>
                            <span>{formatShortTime(item.created_at)}</span>
                          </div>
                          <p className={styles.bubbleBody}>{item.body}</p>
                        </div>
                      </div>
                    );
                  })
                )}
                {partnerTyping && (
                  <div className={styles.typingRow} role="status" aria-live="polite">
                    <span className={styles.typingDots} aria-hidden="true">
                      <span />
                      <span />
                      <span />
                    </span>
                    {otherName || "The other person"} is typing…
                  </div>
                )}
                <div ref={bottomRef} />
              </div>
              {hasNewBelow && (
                <button
                  type="button"
                  className={styles.newPill}
                  onClick={() => scrollToBottom()}
                >
                  New messages <span aria-hidden="true">↓</span>
                </button>
              )}
            </div>

            {canSend ? (
              <>
              {suggestions.length > 0 && (
                <div className={styles.suggestions}>
                  <span className={styles.suggestionsLabel}>Suggested messages</span>
                  <div className={styles.suggestionList}>
                    {suggestions.map((text) => (
                      <button
                        key={text}
                        type="button"
                        className={styles.suggestionChip}
                        onClick={() => useSuggestion(text)}
                        disabled={sending}
                      >
                        {text}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <form className={styles.composer} onSubmit={handleSend}>
                <input
                  ref={inputRef}
                  className={ui.input}
                  value={body}
                  onChange={handleBodyChange}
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
              </>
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
            {canChange && (
              <div className={styles.detailsActions}>
                {canReschedule && (
                  <button
                    type="button"
                    className={`${ui.btn} ${ui.btnSecondary}`}
                    onClick={() => openAction("reschedule")}
                  >
                    Reschedule
                  </button>
                )}
                <button
                  type="button"
                  className={`${ui.btn} ${ui.btnSecondary}`}
                  onClick={() => openAction("cancel")}
                >
                  Cancel appointment
                </button>
              </div>
            )}
            <p className={ui.muted}>
              History stays available for both participants after the visit ends.
            </p>
          </aside>
        </div>
      )}

      {action && appointment && (
        <ConfirmDialog
          eyebrow={action === "reschedule" ? "Reschedule appointment" : "Cancel appointment"}
          title={
            action === "reschedule"
              ? "Reschedule this appointment?"
              : "Cancel this appointment?"
          }
          lead={`${otherName || ""} · ${formatDateTime(appointment.visit_at)}`}
          hint={
            action === "reschedule"
              ? "This cancels the current appointment and opens the booking page so you can pick a new time."
              : user?.role === "student"
                ? "Your consultant gets a notification and the time becomes free to book again."
                : "The student gets a notification and the time becomes free to book again."
          }
          confirmLabel={
            action === "reschedule" ? "Cancel & choose new time" : "Cancel appointment"
          }
          busyLabel={action === "reschedule" ? "Opening booking…" : "Cancelling…"}
          closeLabel="Keep it"
          busy={actionBusy}
          error={actionError}
          onClose={() => setAction(null)}
          onConfirm={handleConfirmAction}
        >
          {action === "cancel" && user?.role === "student" && (
            <div className={ui.field}>
              <label className={ui.label} htmlFor="chat-cancel-reason">
                Reason (optional)
              </label>
              <textarea
                id="chat-cancel-reason"
                className={ui.textarea}
                rows={2}
                maxLength={200}
                value={actionReason}
                onChange={(event) => setActionReason(event.target.value)}
                placeholder="Tell your consultant why you need to cancel."
              />
            </div>
          )}
        </ConfirmDialog>
      )}
    </div>
  );
}
