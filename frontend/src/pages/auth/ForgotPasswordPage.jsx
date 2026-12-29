import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { authApi } from "../../api/client";
import NoticeDialog from "../../components/NoticeDialog";
import ui from "../../styles/ui.module.css";
import styles from "./Auth.module.css";

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [showNotice, setShowNotice] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await authApi.requestPasswordReset(email.trim());
      setShowNotice(true);
      setEmail("");
    } catch (err) {
      setError(err.message || "Unable to send the request now.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={`${styles.page} ${styles.single}`}>
      <div className={styles.panel}>
        <div className={styles.card}>
          <Link to="/login" className={styles.backLink}>← Back to sign in</Link>
          <h2 className={styles.title}>Forgot your password?</h2>
          <p className={styles.subtitle}>
            Type the email on your account. Your request goes to the admin. The admin then
            sets a new password for you.
          </p>

          {error && <div className={ui.alertError} role="alert">{error}</div>}

          <form className={styles.form} onSubmit={handleSubmit}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="reset-email">Email</label>
              <input
                id="reset-email"
                type="email"
                className={ui.input}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                placeholder="name@example.com"
                required
              />
            </div>
            <button
              type="submit"
              className={`${ui.btn} ${ui.btnPrimary} ${styles.submit}`}
              disabled={submitting}
            >
              {submitting ? "Sending..." : "Send request to admin"}
            </button>
          </form>

          <p className={styles.footerText}>
            Remembered it? <Link to="/login">Sign in</Link>
          </p>
        </div>
      </div>

      {showNotice && (
        <NoticeDialog
          eyebrow="Request sent"
          title="Your request went to the admin"
          lead="The admin sees the email you typed. If an account uses that email, the admin will set a new password for you. Go to the DLL office to get the new password."
          buttonLabel="Back to sign in"
          onClose={() => navigate("/login")}
        >
          <p className={ui.muted}>
            This can take some time. Do not send the request again and again.
          </p>
        </NoticeDialog>
      )}
    </div>
  );
}
