import { Link } from "react-router-dom";
import ui from "../styles/ui.module.css";
import { formatDateTime, statusBadgeClass, STATUS_LABELS } from "../utils/format";
import styles from "./AppointmentCard.module.css";

export default function AppointmentCard({ appointment, role, onAction, busy }) {
  const isStudent = role === "student";
  const otherName = isStudent ? appointment.consultant_name : appointment.student_name;
  const { status } = appointment;
  const chatAvailable = status !== "pending";

  return (
    <article className={`${styles.card} ${styles[status] || ""}`}>
      <div className={styles.top}>
        <span className={styles.who}>
          <span className={styles.whoLabel}>{isStudent ? "Consultant" : "Student"}</span>
          {otherName}
        </span>
        <span className={statusBadgeClass(status)}>{STATUS_LABELS[status] || status}</span>
      </div>

      <dl className={styles.facts}>
        <div className={styles.fact}>
          <dt>Visit time</dt>
          <dd>{formatDateTime(appointment.visit_at)}</dd>
        </div>
        {appointment.topic && (
          <div className={styles.fact}>
            <dt>Topic</dt>
            <dd>{appointment.topic}</dd>
          </div>
        )}
      </dl>

      {status === "cancelled" && appointment.decline_reason && (
        <p className={styles.declineNote}>
          <strong>Declined: {appointment.decline_reason}</strong>
          {appointment.decline_note ? ` — ${appointment.decline_note}` : ""}
        </p>
      )}

      <div className={styles.actions}>
        {isStudent && (status === "pending" || status === "confirmed") && (
          <button
            type="button"
            className={`${ui.btn} ${ui.btnSecondary} ${styles.small}`}
            disabled={busy}
            onClick={() => onAction(appointment.id, "cancel")}
          >
            Cancel
          </button>
        )}
        {!isStudent && status === "pending" && (
          <>
            <button
              type="button"
              className={`${ui.btn} ${ui.btnPrimary} ${styles.small}`}
              disabled={busy}
              onClick={() => onAction(appointment.id, "confirm")}
            >
              Confirm
            </button>
            <button
              type="button"
              className={`${ui.btn} ${ui.btnSecondary} ${styles.small}`}
              disabled={busy}
              onClick={() => onAction(appointment.id, "reject")}
            >
              Decline
            </button>
          </>
        )}
        {!isStudent && status === "confirmed" && (
          <>
            <button
              type="button"
              className={`${ui.btn} ${ui.btnPrimary} ${styles.small}`}
              disabled={busy}
              onClick={() => onAction(appointment.id, "complete")}
            >
              Mark Completed
            </button>
            <button
              type="button"
              className={`${ui.btn} ${ui.btnSecondary} ${styles.small}`}
              disabled={busy}
              onClick={() => onAction(appointment.id, "cancel")}
            >
              Cancel
            </button>
          </>
        )}
        {chatAvailable ? (
          <Link
            to={`/appointments/${appointment.id}/chat`}
            className={`${ui.btn} ${ui.btnSecondary} ${styles.small}`}
          >
            Open Chat
          </Link>
        ) : (
          <span className={styles.hint}>Chat opens once confirmed</span>
        )}
      </div>
    </article>
  );
}
