import { useEffect } from "react";
import ui from "../styles/ui.module.css";
import styles from "./ConfirmDialog.module.css";

/**
 * Shared confirmation window. It stops an action from happening by mistake.
 * Put extra fields (reasons, notes) in children.
 */
export default function ConfirmDialog({
  eyebrow = "Please confirm",
  title,
  lead,
  hint,
  children,
  confirmLabel = "Yes, continue",
  busyLabel = "Working…",
  closeLabel = "Keep it",
  tone = "danger",
  busy = false,
  error = "",
  onClose,
  onConfirm,
}) {
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [busy, onClose]);

  return (
    <div
      className={styles.overlay}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <div
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
      >
        <header className={styles.head}>
          <span className={styles.eyebrow}>{eyebrow}</span>
          <h2 id="confirm-title" className={styles.title}>
            {title}
          </h2>
          {lead && <p className={styles.lead}>{lead}</p>}
        </header>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            onConfirm();
          }}
        >
          {children}
          {hint && <p className={ui.muted}>{hint}</p>}
          {error && (
            <div className={ui.alertError} role="alert">
              {error}
            </div>
          )}
          <div className={styles.actions}>
            <button
              type="button"
              className={`${ui.btn} ${ui.btnSecondary}`}
              disabled={busy}
              onClick={onClose}
            >
              {closeLabel}
            </button>
            <button
              type="submit"
              className={`${ui.btn} ${tone === "primary" ? ui.btnPrimary : styles.danger}`}
              disabled={busy}
            >
              {busy ? busyLabel : confirmLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
