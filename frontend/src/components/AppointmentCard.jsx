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
    <article className={styles.card}>
      <div className={styles.top}>
        <span className={styles.who}>
          {isStudent ? "Consultant" : "Student"}: {otherName}
        </span>
        <span className={statusBadgeClass(status)}>{STATUS_LABELS[status] || status}</span>
      </div>
      <p className={styles.meta}>Visit time: {formatDateTime(appointment.visit_at)}</p>
      {appointment.topic && <p className={styles.topic}>Topic: {appointment.topic}</p>}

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
