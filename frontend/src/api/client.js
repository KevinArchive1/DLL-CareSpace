const API_ROOT = `${(import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/$/, "")}/v1`;
const ACCESS_KEY = "dll_carespace_access";
const REFRESH_KEY = "dll_carespace_refresh";

class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

export const SESSION_EXPIRED_EVENT = "dll:session-expired";

export const getAccessToken = () => localStorage.getItem(ACCESS_KEY);
export const getRefreshToken = () => localStorage.getItem(REFRESH_KEY);

function signalSessionExpired() {
  clearTokens();
  window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
}

/* Read the "exp" claim (seconds) from a JWT. Returns ms since epoch, or null. */
export function getTokenExpiry(token) {
  if (!token) return null;
  try {
    const payload = token.split(".")[1];
    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const data = JSON.parse(atob(base64));
    return typeof data.exp === "number" ? data.exp * 1000 : null;
  } catch {
    return null;
  }
}

export const getAccessTokenExpiry = () => getTokenExpiry(getAccessToken());

function setTokens(access, refresh) {
  localStorage.setItem(ACCESS_KEY, access);
  if (refresh) localStorage.setItem(REFRESH_KEY, refresh);
}

export function clearTokens() {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
}

function errorMessage(data, fallback) {
  if (!data || typeof data !== "object") return fallback;
  if (typeof data.detail === "string") return data.detail;
  for (const [field, value] of Object.entries(data)) {
    const text = Array.isArray(value) ? value[0] : value;
    if (typeof text === "string") {
      return field === "non_field_errors" ? text : `${field}: ${text}`;
    }
  }
  return fallback;
}

async function rawRequest(path, { method = "GET", body, auth = true } = {}) {
  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const token = auth ? getAccessToken() : null;
  if (token) headers.Authorization = `Bearer ${token}`;
  return fetch(`${API_ROOT}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

export async function refreshAccessToken() {
  const refresh = getRefreshToken();
  if (!refresh) return false;
  let response;
  try {
    response = await rawRequest("/auth/token/refresh/", {
      method: "POST",
      body: { refresh },
      auth: false,
    });
  } catch {
    /* Network down: keep the tokens and try again later. */
    return false;
  }
  if (!response.ok) {
    signalSessionExpired();
    return false;
  }
  const data = await response.json();
  setTokens(data.access, data.refresh || refresh);
  return true;
}

export async function apiRequest(path, options = {}) {
  let response = await rawRequest(path, options);
  if (response.status === 401 && options.auth !== false && getRefreshToken()) {
    if (await refreshAccessToken()) {
      response = await rawRequest(path, options);
    }
  }
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    if (response.status === 401) signalSessionExpired();
    throw new ApiError(
      errorMessage(data, `Request failed (${response.status}).`),
      response.status,
      data
    );
  }
  if (response.status === 204 || response.status === 205) return null;
  return response.json();
}

function queryString(params = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, String(value));
    }
  });
  const text = search.toString();
  return text ? `?${text}` : "";
}

export const authApi = {
  async login(username, password) {
    const tokens = await apiRequest("/auth/token/", {
      method: "POST",
      body: { username, password },
      auth: false,
    });
    setTokens(tokens.access, tokens.refresh);
    return apiRequest("/auth/me/");
  },
  register(payload) {
    return apiRequest("/auth/register/", { method: "POST", body: payload, auth: false });
  },
  async logout() {
    const refresh = getRefreshToken();
    try {
      if (refresh) {
        await apiRequest("/auth/logout/", { method: "POST", body: { refresh } });
      }
    } finally {
      clearTokens();
    }
  },
  me: () => apiRequest("/auth/me/"),
  updateMe: (payload) => apiRequest("/auth/me/", { method: "PATCH", body: payload }),
  changePassword: (payload) =>
    apiRequest("/auth/change-password/", { method: "POST", body: payload }),
  requestPasswordReset: (email) =>
    apiRequest("/auth/password-reset/", { method: "POST", body: { email }, auth: false }),
  resetPassword: (payload) =>
    apiRequest("/auth/password-reset/confirm/", {
      method: "POST",
      body: payload,
      auth: false,
    }),
};

export const bookingApi = {
  getConsultants: () => apiRequest("/consultants/"),
  getAppointments: (params) => apiRequest(`/appointments/${queryString(params)}`),
  createAppointment: (payload) =>
    apiRequest("/appointments/", { method: "POST", body: payload }),
  action: (id, action, body) =>
    apiRequest(`/appointments/${id}/${action}/`, { method: "POST", body }),
  getAvailability: (params) => apiRequest(`/appointments/availability/${queryString(params)}`),
  getBookingWindow: () => apiRequest("/appointments/booking-window/"),
  updateBookingWindow: (payload) =>
    apiRequest("/appointments/booking-window/", { method: "PUT", body: payload }),
  getNotifications: () => apiRequest("/appointments/notifications/"),
  markNotificationRead: (id) =>
    apiRequest(`/appointments/notifications/${id}/read/`, { method: "PATCH" }),
  markAllNotificationsRead: () =>
    apiRequest("/appointments/notifications/read-all/", { method: "POST" }),
  getUnavailability: (params) =>
    apiRequest(`/appointments/unavailability/${queryString(params)}`),
  createUnavailability: (payload) =>
    apiRequest("/appointments/unavailability/", { method: "POST", body: payload }),
  deleteUnavailability: (id) =>
    apiRequest(`/appointments/unavailability/${id}/`, { method: "DELETE" }),
};

export const chatApi = {
  getMessages: (appointmentId) =>
    apiRequest(`/appointments/${appointmentId}/messages/`),
  sendMessage: (appointmentId, body) =>
    apiRequest(`/appointments/${appointmentId}/messages/`, { method: "POST", body: { body } }),
  markRead: (appointmentId) =>
    apiRequest(`/appointments/${appointmentId}/messages/read/`, { method: "POST" }),
  sendTyping: (appointmentId) =>
    apiRequest(`/appointments/${appointmentId}/messages/typing/`, { method: "POST" }),
  getUnreadMessages: () => apiRequest("/appointments/messages-unread/"),
};

export const adminApi = {
  getAccounts: (params) => apiRequest(`/admin/accounts/${queryString(params)}`),
  createAccount: (payload) =>
    apiRequest("/admin/accounts/", { method: "POST", body: payload }),
  updateAccount: (id, payload) =>
    apiRequest(`/admin/accounts/${id}/`, { method: "PATCH", body: payload }),
  deactivateAccount: (id) =>
    apiRequest(`/admin/accounts/${id}/`, { method: "DELETE" }),
  getActivity: () => apiRequest("/admin/activity/"),
  getPasswordRequests: () => apiRequest("/admin/password-requests/"),
  setPasswordRequestPassword: (id, newPassword) =>
    apiRequest(`/admin/password-requests/${id}/`, {
      method: "POST",
      body: { new_password: newPassword },
    }),
  dismissPasswordRequest: (id) =>
    apiRequest(`/admin/password-requests/${id}/`, { method: "DELETE" }),
};
