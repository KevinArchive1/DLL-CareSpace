import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { bookingApi, chatApi } from "../api/client";
import useLiveData from "../hooks/useLiveData";

const POLL_MS = 8000;
const EMPTY = { results: [], unread_count: 0 };
const EMPTY_MESSAGES = { count: 0, by_appointment: {} };

const NotificationsContext = createContext(null);

/* One shared inbox for the header bell, the nav badge, and the dashboard panel. */
export function NotificationsProvider({ children }) {
  const [data, setData] = useState(EMPTY);
  const [messages, setMessages] = useState(EMPTY_MESSAGES);
  const [failed, setFailed] = useState(false);

  const refresh = useCallback(async () => {
    // Each request updates on its own, so one failure does not blank the other.
    const [inbox, unread] = await Promise.allSettled([
      bookingApi.getNotifications(),
      chatApi.getUnreadMessages(),
    ]);
    if (inbox.status === "fulfilled") setData(inbox.value);
    if (unread.status === "fulfilled") setMessages(unread.value);
    setFailed(inbox.status === "rejected" && unread.status === "rejected");
  }, []);

  const { loading } = useLiveData(refresh, POLL_MS);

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
    () => ({
      ...data,
      loading,
      failed,
      unreadMessages: messages.by_appointment || {},
      unreadTotal: messages.count || 0,
      refresh,
      markRead,
      markAllRead,
    }),
    [data, messages, loading, failed, refresh, markRead, markAllRead],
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
