import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import useFocusTrap from "../hooks/useFocusTrap";
import Icon from "./Icon";
import NotificationList from "./NotificationList";
import { useNotifications } from "../context/NotificationsContext";
import ui from "../styles/ui.module.css";
import styles from "./NotificationBell.module.css";

export default function NotificationBell() {
  const { unread_count: unread, refresh, markAllRead } = useNotifications();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const drawerRef = useRef(null);
  const close = () => setOpen(false);
  useFocusTrap(drawerRef, open);

  useEffect(() => {
    if (!open) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  const toggle = () => {
    if (!open) refresh();
    setOpen(!open);
  };

  return (
    <div className={styles.wrap}>
      <button
        type="button"
        className={`${styles.trigger} ${open ? styles.triggerOpen : ""}`}
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={toggle}
      >
        <Icon name="bell" size={20} />
        {unread > 0 && (
          <span className={styles.badge} aria-hidden="true">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
      {/* Tells screen-reader users when the number of unread notifications changes. */}
      <span className={ui.srOnly} role="status" aria-live="polite" aria-atomic="true">
        {unread > 0
          ? `${unread} unread ${unread === 1 ? "notification" : "notifications"}`
          : ""}
      </span>

      {open &&
        createPortal(
          <>
            <div className={styles.backdrop} onClick={close} aria-hidden="true" />
            <aside
              id={panelId}
              ref={drawerRef}
              className={styles.drawer}
              role="dialog"
              aria-modal="true"
              aria-label="Notifications"
              tabIndex={-1}
            >
              <div className={styles.head}>
                <div className={styles.headText}>
                  <h2 className={styles.title}>Notifications</h2>
                  <span className={styles.subtitle} role="status">
                    {unread > 0 ? `${unread} unread` : "You are all caught up"}
                  </span>
                </div>
                <button
                  type="button"
                  className={styles.closeButton}
                  onClick={close}
                  aria-label="Close notifications"
                >
                  <Icon name="close" size={17} />
                </button>
              </div>

              {unread > 0 && (
                <button
                  type="button"
                  className={`${ui.btn} ${ui.btnSecondary} ${styles.markAll}`}
                  onClick={markAllRead}
                >
                  Mark all as read
                </button>
              )}

              <NotificationList onNavigate={close} />
            </aside>
          </>,
          document.body,
        )}
    </div>
  );
}
