import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { authApi } from "../../api/client";
import ui from "../../styles/ui.module.css";
import styles from "./Auth.module.css";

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const uid = params.get("uid") || "";
  const token = params.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const linkMissing = !uid || !token;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    if (password !== confirm) {
      setError("The two passwords are not the same.");
      return;
    }
    setSubmitting(true);
    try {
      await authApi.resetPassword({ uid, token, new_password: password });
      setDone(true);
    } catch (err) {
      setError(err.message || "Unable to set the new password.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={`${styles.page} ${styles.single}`}>
      <div className={styles.panel}>
        <div className={styles.card}>
          <Link to="/login" className={styles.backLink}>← Back to sign in</Link>
          <h2 className={styles.title}>Set a new password</h2>
          <p className={styles.subtitle}>Choose a password you have not used before.</p>

          {linkMissing && (
            <div className={ui.alertError} role="alert">
              This link is not complete. Open the link from your email again, or ask for a new one.
            </div>
          )}
          {done && (
            <div className={ui.alertSuccess} role="status">
              Your password is new. You can sign in now.
            </div>
          )}
          {error && <div className={ui.alertError} role="alert">{error}</div>}

          {!done && !linkMissing && (
            <form className={styles.form} onSubmit={handleSubmit}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="new-password">New password</label>
                <input
                  id="new-password"
                  type="password"
                  className={ui.input}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
              </div>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="confirm-password">Type it again</label>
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
              <button
                type="submit"
                className={`${ui.btn} ${ui.btnPrimary} ${styles.submit}`}
                disabled={submitting}
              >
                {submitting ? "Saving..." : "Save new password"}
              </button>
            </form>
          )}

          <p className={styles.footerText}>
            {done ? <Link to="/login">Sign in</Link> : <Link to="/forgot-password">Send a new link</Link>}
          </p>
        </div>
      </div>
    </div>
  );
}
