import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { bookingApi } from "../api/client";
import useLiveData from "../hooks/useLiveData";

const POLL_MS = 8000;
const EMPTY = { results: [], unread_count: 0 };

const NotificationsContext = createContext(null);

/* One shared inbox for the header bell and the dashboard panel. */
export function NotificationsProvider({ children }) {
  const [data, setData] = useState(EMPTY);

  const refresh = useCallback(async () => {
    try {
      setData(await bookingApi.getNotifications());
    } catch {
      /* Keep the last list when a refresh fails. */
    }
  }, []);

  useLiveData(refresh, POLL_MS);

  const markRead = useCallback(
    async (id) => {
      setData((prev) => {
        const target = prev.results.find((item) => item.id === id);
        if (!target || target.is_read) return prev;
        return {
          results: prev.results.map((item) =>
            item.id === id ? { ...item, is_read: true } : item,
          ),
          unread_count: Math.max(0, prev.unread_count - 1),
        };
      });
      try {
        await bookingApi.markNotificationRead(id);
      } catch {
        refresh();
      }
    },
    [refresh],
  );

  const markAllRead = useCallback(async () => {
    setData((prev) => ({
      results: prev.results.map((item) => ({ ...item, is_read: true })),
      unread_count: 0,
    }));
    try {
      await bookingApi.markAllNotificationsRead();
    } catch {
      refresh();
    }
  }, [refresh]);

  const value = useMemo(
    () => ({ ...data, refresh, markRead, markAllRead }),
    [data, refresh, markRead, markAllRead],
  );

  return (
    <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationsContext);
  if (!context) {
    throw new Error("useNotifications must be used inside NotificationsProvider.");
  }
  return context;
}
