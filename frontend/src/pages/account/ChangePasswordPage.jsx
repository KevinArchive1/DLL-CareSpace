import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { authApi, clearTokens } from "../../api/client";
import Icon from "../../components/Icon";
import { useAuth } from "../../context/AuthContext";
import ui from "../../styles/ui.module.css";
import dashboard from "../dashboard/Dashboard.module.css";
import styles from "./ChangePassword.module.css";

/** Signed-in students and consultants set a new password here. */
export default function ChangePasswordPage() {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    if (next !== confirm) {
      setError("The two new passwords are not the same.");
      return;
    }
    if (next === current) {
      setError("The new password is the same as the current one. Choose a different one.");
      return;
    }
    setSaving(true);
    try {
      await authApi.changePassword({ old_password: current, new_password: next });
      setCurrent("");
      setNext("");
      setConfirm("");
      setDone(true);
    } catch (err) {
      setError(err.message || "Unable to change the password.");
    } finally {
      setSaving(false);
    }
  };

  const handleSignIn = async () => {
    try {
      await logout();
    } catch {
      // The server already closed the sessions, so a failed call is fine here.
      clearTokens();
    } finally {
      navigate("/login", { replace: true });
    }
  };

  return (
    <div className={styles.page}>
      <div className={dashboard.pageHead}>
        <div>
          <span className={styles.eyebrow}>Account</span>
          <h1 className={dashboard.pageTitle}>Change password</h1>
          <p className={dashboard.pageLead}>
            Type your current password, then choose a new one.
          </p>
        </div>
      </div>

      <div className={styles.columns}>
        <section className={`${ui.card} ${styles.card}`}>
          {done ? (
            <>
              <div className={ui.alertSuccess} role="status">
                Your password is new. Use it the next time you sign in.
              </div>
              <p className={ui.muted}>
                We signed out your other sessions. This page cannot keep your session
                open with the old password, so sign in again.
              </p>
              <button
                type="button"
                className={`${ui.btn} ${ui.btnPrimary}`}
                onClick={handleSignIn}
              >
                Go to sign in
              </button>
            </>
          ) : (
            <form className={styles.form} onSubmit={handleSubmit}>
              {error && (
                <div className={ui.alertError} role="alert">
                  {error}
                </div>
              )}

              <div className={ui.field}>
                <label className={ui.label} htmlFor="current-password">
                  Current password
                </label>
                <input
                  id="current-password"
                  type="password"
                  className={ui.input}
                  value={current}
                  onChange={(e) => setCurrent(e.target.value)}
                  autoComplete="current-password"
                  required
                />
              </div>

              <div className={ui.field}>
                <label className={ui.label} htmlFor="next-password">
                  New password
                </label>
                <input
                  id="next-password"
                  type="password"
                  className={ui.input}
                  value={next}
                  onChange={(e) => setNext(e.target.value)}
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
                <span className={ui.muted}>
                  Use 8 or more letters, numbers and symbols. Do not use your name
                  or a common word.
                </span>
              </div>

              <div className={ui.field}>
                <label className={ui.label} htmlFor="confirm-password">
                  Type it again
                </label>
                <input
                  id="confirm-password"
                  type="password"
                  className={ui.input}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
              </div>

              <div className={styles.actions}>
                <button
                  type="submit"
                  className={`${ui.btn} ${ui.btnPrimary}`}
                  disabled={saving}
                >
                  <Icon name="check" size={17} />
                  {saving ? "Saving..." : "Save new password"}
                </button>
              </div>
            </form>
          )}
        </section>

        <aside className={styles.side}>
          <section className={`${ui.card} ${styles.infoCard}`}>
            <h2 className={styles.infoTitle}>
              <Icon name="lock" size={16} /> Good to know
            </h2>
            <ul className={styles.infoList}>
              <li>Your new password works at once.</li>
              <li>The old password stops working.</li>
              <li>Other devices are signed out.</li>
              <li>Forgot the current password? Ask the admin, or use the reset link on the sign-in page.</li>
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
