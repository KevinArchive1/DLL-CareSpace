import NotificationList from "./NotificationList";
import { useNotifications } from "../context/NotificationsContext";
import ui from "../styles/ui.module.css";
import styles from "./NotificationsPanel.module.css";

export default function NotificationsPanel({ pageSize = 5 }) {
  const { unread_count: unread } = useNotifications();

  return (
    <section className={`${ui.card} ${styles.panel}`}>
      <div className={styles.head}>
        <h2>Notifications</h2>
        {unread > 0 && <span className={styles.count}>{unread} unread</span>}
      </div>
      <NotificationList pageSize={pageSize} />
    </section>
  );
}
