import { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  SESSION_EXPIRED_EVENT,
  authApi,
  getAccessToken,
  getAccessTokenExpiry,
  getRefreshToken,
  refreshAccessToken,
} from "../api/client";

const AuthContext = createContext(null);

/* Renew the access token this long before it ends, so a long chat message never fails. */
const REFRESH_LEAD_MS = 60 * 1000;
const REFRESH_CHECK_MS = 30 * 1000;

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);

  useEffect(() => {
    let active = true;
    if (!getAccessToken()) {
      setLoading(false);
      return undefined;
    }
    authApi
      .me()
      .then((profile) => {
        if (active) setUser(profile);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  /* The API client fires this when the refresh token is rejected. */
  useEffect(() => {
    const onExpired = () => {
      setUser(null);
      setSessionExpired(true);
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, []);

  /* Quietly refresh the token before it expires while the user is signed in. */
  useEffect(() => {
    if (!user) return undefined;
    let active = true;

    const renewIfNeeded = async () => {
      if (!active || !getRefreshToken()) return;
      const expiry = getAccessTokenExpiry();
      if (expiry !== null && expiry - Date.now() > REFRESH_LEAD_MS) return;
      await refreshAccessToken();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") renewIfNeeded();
    };

    renewIfNeeded();
    const timer = window.setInterval(renewIfNeeded, REFRESH_CHECK_MS);
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [user]);

  const login = useCallback(async (username, password) => {
    const profile = await authApi.login(username, password);
    setSessionExpired(false);
    setUser(profile);
    return profile;
  }, []);

  const register = useCallback(async (payload) => {
    return authApi.register(payload);
  }, []);

  const logout = useCallback(async () => {
    await authApi.logout();
    setSessionExpired(false);
    setUser(null);
  }, []);

  /* Keep the signed-in user in sync after a profile change. */
  const updateUser = useCallback((profile) => {
    setUser((prev) => (prev ? { ...prev, ...profile } : profile));
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, loading, sessionExpired, login, register, logout, updateUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
