import ui from "../styles/ui.module.css";

export const DISPLAY_TIMEZONE = import.meta.env.VITE_DISPLAY_TIMEZONE || "Asia/Manila";
export const CAMPUS_UTC_OFFSET = import.meta.env.VITE_CAMPUS_UTC_OFFSET || "+08:00";

export const STATUS_LABELS = {
  pending: "Pending",
  confirmed: "Confirmed",
  cancelled: "Cancelled",
  completed: "Completed",
};

export function statusBadgeClass(status) {
  const key = `badge${status.charAt(0).toUpperCase()}${status.slice(1)}`;
  return `${ui.badge} ${ui[key] || ""}`;
}

export function formatDateTime(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleString(undefined, {
    timeZone: DISPLAY_TIMEZONE,
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatShortTime(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleTimeString(undefined, {
    timeZone: DISPLAY_TIMEZONE,
    hour: "numeric",
    minute: "2-digit",
  });
}

export function campusToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: DISPLAY_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function campusDateAfter(days) {
  const date = new Date(`${campusToday()}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function toCampusIso(date, time) {
  return `${date}T${time}:00${CAMPUS_UTC_OFFSET}`;
}

export function displayName(user) {
  return user?.display_name || user?.username || "Unknown";
}
