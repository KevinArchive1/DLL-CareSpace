import { useState } from "react";
import ui from "../styles/ui.module.css";
import { formatDateTime } from "../utils/format";
import ConfirmDialog from "./ConfirmDialog";
import styles from "./DeclineDialog.module.css";

const DECLINE_REASONS = [
  "Time is not available",
  "Outside my office hours",
  "Schedule conflict",
  "Please choose another time",
  "Need more details first",
];

/**
 * Confirmation window a consultant sees before declining a request.
 * It asks for a preset reason and an optional personal message.
 */
export default function DeclineDialog({ appointment, busy, error, onClose, onConfirm }) {
  const [reason, setReason] = useState(DECLINE_REASONS[0]);
  const [note, setNote] = useState("");

  return (
    <ConfirmDialog
      eyebrow="Decline request"
      title="Why are you declining this request?"
      lead={`${appointment?.student_name ? `${appointment.student_name} · ` : ""}${formatDateTime(
        appointment?.visit_at
      )}`}
      hint="The student gets this reason in a notification. You cannot undo this."
      confirmLabel="Decline request"
      busyLabel="Declining…"
      closeLabel="Keep request"
      busy={busy}
      error={error}
      onClose={onClose}
      onConfirm={() => onConfirm({ reason, note: note.trim() })}
    >
      <fieldset className={styles.fieldset}>
        <legend className={ui.label}>Choose a reason</legend>
        <div className={styles.reasons}>
          {DECLINE_REASONS.map((option) => (
            <label
              key={option}
              className={`${styles.reason} ${reason === option ? styles.reasonActive : ""}`}
            >
              <input
                type="radio"
                name="decline-reason"
                value={option}
                checked={reason === option}
                onChange={() => setReason(option)}
              />
              <span>{option}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className={ui.field}>
        <label className={ui.label} htmlFor="decline-note">
          Personal message (optional)
        </label>
        <textarea
          id="decline-note"
          className={ui.textarea}
          rows={3}
          maxLength={500}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Write a short note for the student."
        />
        <span className={styles.count}>{note.length}/500</span>
      </div>
    </ConfirmDialog>
  );
}
