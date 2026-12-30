import { campusToday, DISPLAY_TIMEZONE } from "./format";

export const NOTIFICATION_LABELS = {
  booking_request: "New appointment request",
  booking_confirmed: "Appointment confirmed",
  booking_rejected: "Appointment declined",
  booking_cancelled: "Appointment cancelled",
  booking_completed: "Appointment completed",
  booking_reminder: "Visit reminder",
  new_message: "New message",
  account_created: "New student account",
};

export const NOTIFICATION_ICONS = {
  booking_request: "calendar",
  booking_confirmed: "check",
  booking_rejected: "close",
  booking_cancelled: "alert-triangle",
  booking_completed: "check",
  booking_reminder: "calendar",
  new_message: "chat",
  account_created: "user",
};

/**
 * Where a notification should take the reader. Admins only view appointments,
 * so they get no shortcut. Other roles go to the chat when an appointment is
 * linked, except for a new request, which opens the dashboard.
 */
export function notificationLink(notification, role) {
  const { kind, appointment } = notification;
  if (!appointment || role === "admin") return null;
  if (kind === "booking_request") return { to: "/dashboard", label: "Open dashboard" };
  if (kind === "booking_reminder") return { to: "/dashboard", label: "Open dashboard" };
  return { to: `/appointments/${appointment}/chat`, label: "Open chat" };
}

/* "Today, 2:30 PM" for today, otherwise "Dec 27, 2:30 PM". */
export function formatNotificationTime(iso) {
  if (!iso) return "";
  const when = new Date(iso);
  const day = new Intl.DateTimeFormat("en-CA", {
    timeZone: DISPLAY_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(when);
  const time = when.toLocaleTimeString(undefined, {
    timeZone: DISPLAY_TIMEZONE,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  if (day === campusToday()) return `Today, ${time}`;
  const date = when.toLocaleDateString(undefined, {
    timeZone: DISPLAY_TIMEZONE,
    month: "short",
    day: "numeric",
  });
  return `${date}, ${time}`;
}
