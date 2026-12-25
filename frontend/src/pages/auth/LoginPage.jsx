import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import ui from "../../styles/ui.module.css";
import styles from "./Auth.module.css";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await login(username.trim(), password);
      navigate(location.state?.from || "/dashboard", { replace: true });
    } catch (err) {
      setError(err.message || "Unable to sign in.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={styles.page}>
      <aside className={styles.aside}>
        <h1 className={styles.asideTitle}>Your feelings matter. Support can start here.</h1>
        <p className={styles.asideText}>
          Sign in to request a consultation, check your schedule, and chat with your consultant
          at DLL carespace.
        </p>
        <p className={styles.asideNote}>
          Use AI to reflect, not to depend on. Human support is always here when you need it.
        </p>
      </aside>

      <div className={styles.panel}>
        <div className={`${ui.card} ${styles.formCard}`}>
          <Link to="/" className={styles.backLink}>← Back to public site</Link>
          <h2 className={styles.title}>Sign In</h2>
          <p className={styles.subtitle}>Enter your username and password to continue.</p>

          {location.state?.registered && (
            <div className={ui.alertSuccess} role="status">
              Account created. You can now sign in.
            </div>
          )}
          {error && <div className={ui.alertError} role="alert">{error}</div>}

          <form className={styles.form} onSubmit={handleSubmit}>
            <div className={ui.field}>
              <label className={ui.label} htmlFor="login-username">Username / Student ID</label>
              <input
                id="login-username"
                className={ui.input}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                required
              />
            </div>
            <div className={ui.field}>
              <label className={ui.label} htmlFor="login-password">Password</label>
              <input
                id="login-password"
                type="password"
                className={ui.input}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
            </div>
            <button
              type="submit"
              className={`${ui.btn} ${ui.btnPrimary} ${styles.submit}`}
              disabled={submitting}
            >
              {submitting ? "Signing in..." : "Sign In"}
            </button>
          </form>

          <p className={styles.footerText}>
            New student? <Link to="/register">Create an account</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
