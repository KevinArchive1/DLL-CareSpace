import ui from "../styles/ui.module.css";

export const DISPLAY_TIMEZONE = import.meta.env.VITE_DISPLAY_TIMEZONE || "Asia/Manila";
const CAMPUS_UTC_OFFSET = import.meta.env.VITE_CAMPUS_UTC_OFFSET || "+08:00";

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
    hour12: true,
  });
}

/* "13:30" or "13:30:00" -> "1:30 PM" */
export function formatClock(value) {
  if (!value) return "";
  const [hourText, minuteText = "00"] = String(value).split(":");
  const hour = Number(hourText);
  if (Number.isNaN(hour)) return String(value);
  const suffix = hour < 12 ? "AM" : "PM";
  return `${hour % 12 || 12}:${minuteText.slice(0, 2)} ${suffix}`;
}

/* Start times every 30 minutes from open to close, as "HH:MM" text. */
export function buildTimeSlots(openTime, closeTime) {
  const toMinutes = (value) => {
    const [hours, minutes] = String(value).split(":").map(Number);
    return hours * 60 + minutes;
  };
  const pad = (number) => String(number).padStart(2, "0");
  const start = toMinutes(openTime);
  const end = toMinutes(closeTime);
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return [];
  const slots = [];
  for (let total = start; total <= end; total += 30) {
    slots.push(`${pad(Math.floor(total / 60))}:${pad(total % 60)}`);
  }
  return slots;
}

export function formatShortTime(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleTimeString(undefined, {
    timeZone: DISPLAY_TIMEZONE,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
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
