import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useNotifications } from "../context/NotificationsContext";
import usePagination from "../hooks/usePagination";
import Icon from "./Icon";
import Pagination from "./Pagination";
import StateMessage from "./StateMessage";
import ui from "../styles/ui.module.css";
import {
  NOTIFICATION_ICONS,
  NOTIFICATION_LABELS,
  formatNotificationTime,
  notificationLink,
} from "../utils/notifications";
import styles from "./NotificationList.module.css";

/* The notification list shared by the header bell and the dashboard panel. */
export default function NotificationList({ onNavigate, pageSize = 0 }) {
  const { user } = useAuth();
  const { results, markRead, loading, failed, refresh } = useNotifications();
  const pager = usePagination(results, pageSize || 50);
  // Bell drawer (pageSize = 0) keeps showing every item on one scrolling list.

  if (loading) {
    return <StateMessage kind="loading" title="Loading notifications..." />;
  }

  if (failed && results.length === 0) {
    return (
      <StateMessage
        kind="error"
        title="We could not load your notifications."
        onRetry={refresh}
      />
    );
  }

  if (results.length === 0) {
    return (
      <div className={styles.empty}>
        <span className={styles.emptyIcon}>
          <Icon name="bell" size={22} />
        </span>
        <p>No notifications yet.</p>
        <span>New requests, replies, and updates appear here.</span>
      </div>
    );
  }

  return (
    <>
      <ul className={styles.list}>
        {(pageSize > 0 ? pager.pageItems : results).map((item) => {
          const link = notificationLink(item, user?.role);
          return (
            <li key={item.id} className={`${styles.item} ${item.is_read ? "" : styles.unread}`}>
              <span className={styles.itemIcon}>
                <Icon name={NOTIFICATION_ICONS[item.kind] || "sparkle"} size={16} />
              </span>
              <div className={styles.itemBody}>
                <div className={styles.itemTop}>
                  <strong className={styles.itemTitle}>
                    {NOTIFICATION_LABELS[item.kind] || item.kind}
                  </strong>
                  {!item.is_read && (
                    <>
                      <span className={styles.dot} aria-hidden="true" />
                      <span className={ui.srOnly}>Unread</span>
                    </>
                  )}
                </div>
                {item.message && <p className={styles.message}>{item.message}</p>}
                <div className={styles.itemFoot}>
                  <span className={styles.time}>{formatNotificationTime(item.created_at)}</span>
                  <span className={styles.footActions}>
                    {!item.is_read && (
                      <button
                        type="button"
                        className={styles.markOne}
                        onClick={() => markRead(item.id)}
                      >
                        Mark read
                      </button>
                    )}
                    {link && (
                      <Link
                        to={link.to}
                        className={styles.itemLink}
                        onClick={() => {
                          if (!item.is_read) markRead(item.id);
                          if (onNavigate) onNavigate();
                        }}
                      >
                        {link.label}
                      </Link>
                    )}
                  </span>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {pageSize > 0 && (
        <Pagination
          label="Notifications pagination"
          page={pager.page}
          pageCount={pager.pageCount}
          pageSize={pager.pageSize}
          totalItems={pager.totalItems}
          onPageChange={pager.setPage}
        />
      )}
    </>
  );
}
