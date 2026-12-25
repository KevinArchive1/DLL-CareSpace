import { useCallback, useEffect, useState } from "react";
import { bookingApi } from "../api/client";
import ui from "../styles/ui.module.css";
import styles from "./NotificationsPanel.module.css";

const LABELS = {
  booking_request: "New appointment request",
  booking_confirmed: "Appointment confirmed",
  booking_rejected: "Appointment declined",
  booking_cancelled: "Appointment cancelled",
};

export default function NotificationsPanel({ refreshKey = 0 }) {
  const [data, setData] = useState({ results: [], unread_count: 0 });
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setData(await bookingApi.getNotifications());
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const markRead = async (id) => {
    try {
      await bookingApi.markNotificationRead(id);
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <section className={`${ui.card} ${styles.panel}`}>
      <div className={styles.head}>
        <h2>Notifications</h2>
        {data.unread_count > 0 && <span className={styles.count}>{data.unread_count} unread</span>}
      </div>
      {error && <div className={ui.alertError} role="alert">{error}</div>}
      {data.results.length === 0 ? (
        <p className={ui.empty}>No notifications yet.</p>
      ) : (
        <ul className={styles.list}>
          {data.results.map((item) => (
            <li
              key={item.id}
              className={`${styles.item} ${item.is_read ? "" : styles.unread}`}
            >
              <div>
                <strong>{LABELS[item.kind] || item.kind}</strong>
                {item.message && <p className={styles.message}>{item.message}</p>}
              </div>
              {!item.is_read && (
                <button
                  type="button"
                  className={styles.markButton}
                  onClick={() => markRead(item.id)}
                >
                  Mark read
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
