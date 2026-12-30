import { useEffect, useRef } from "react";
import useFocusTrap from "../hooks/useFocusTrap";
import ui from "../styles/ui.module.css";
import styles from "./NoticeDialog.module.css";

/** A small window that tells the person what happened. It has one button. */
export default function NoticeDialog({
  eyebrow = "Request sent",
  title,
  lead,
  children,
  buttonLabel = "Got it",
  onClose,
}) {
  const dialogRef = useRef(null);
  useFocusTrap(dialogRef);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      className={styles.overlay}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="notice-title"
        tabIndex={-1}
      >
        <header className={styles.head}>
          <span className={styles.eyebrow}>{eyebrow}</span>
          <h2 id="notice-title" className={styles.title}>
            {title}
          </h2>
          {lead && <p className={styles.lead}>{lead}</p>}
        </header>
        {children}
        <div className={styles.actions}>
          <button
            type="button"
            className={`${ui.btn} ${ui.btnPrimary}`}
            onClick={onClose}
            autoFocus
          >
            {buttonLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
