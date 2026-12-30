import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Icon from "../../components/Icon";
import { useAuth } from "../../context/AuthContext";
import ui from "../../styles/ui.module.css";
import styles from "./Auth.module.css";

const PERKS = [
  { icon: "heart", label: "Human support, always" },
  { icon: "shield", label: "Private by design" },
  { icon: "sparkle", label: "AI to reflect, not depend" },
];

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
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
        <div className={styles.asideGlow} aria-hidden="true" />
        <div className={styles.asideDots} aria-hidden="true" />
        <svg className={styles.asideWave} viewBox="0 0 200 200" aria-hidden="true">
          <circle cx="100" cy="100" r="92" fill="none" stroke="currentColor" strokeWidth="14" />
          <circle cx="100" cy="100" r="58" fill="none" stroke="currentColor" strokeWidth="14" />
        </svg>
        <div className={styles.asideInner}>
          <Link to="/" className={styles.brand}>
            <img
              className={styles.brandMark}
              src="/assets/images/brand-logo.png"
              alt=""
              width="40"
              height="40"
            />
            <span>DLL carespace</span>
          </Link>
          <h1 className={styles.asideTitle}>Your feelings matter. Support can start here.</h1>
          <p className={styles.asideText}>
            Sign in to request a consultation, check your schedule, and chat with your consultant.
          </p>
          <ul className={styles.chips}>
            {PERKS.map((perk) => (
              <li key={perk.label} className={styles.chip}>
                <Icon name={perk.icon} size={15} />
                {perk.label}
              </li>
            ))}
          </ul>
          <figure className={styles.art}>
            <img
              src="/assets/images/auth-login.jpg"
              alt="A student sits calmly with a phone, next to a friendly penguin."
              width="1000"
              height="743"
            />
          </figure>
        </div>
      </aside>

      <div className={styles.panel}>
        <div className={styles.card}>
          <Link to="/" className={styles.backLink}>← Back to public site</Link>
          <h2 className={styles.title}>Welcome back</h2>
          <p className={styles.subtitle}>Enter your username and password to continue.</p>

          {location.state?.expired && (
            <div className={ui.alertError} role="alert">
              Your session expired. Please sign in again. Your messages are still saved.
            </div>
          )}
          {location.state?.registered && (
            <div className={ui.alertSuccess} role="status">
              Account created. You can now sign in.
            </div>
          )}
          {error && <div className={ui.alertError} role="alert">{error}</div>}

          <form className={styles.form} onSubmit={handleSubmit}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="login-username">Username / Student ID</label>
              <div className={styles.inputWrap}>
                <span className={styles.inputIcon}><Icon name="user" size={17} /></span>
                <input
                  id="login-username"
                  className={`${ui.input} ${styles.inputPad}`}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  autoCapitalize="none"
                  placeholder="e.g. 2024-00123"
                  required
                />
              </div>
            </div>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="login-password">Password</label>
              <div className={styles.inputWrap}>
                <span className={styles.inputIcon}><Icon name="lock" size={17} /></span>
                <input
                  id="login-password"
                  type={showPass ? "text" : "password"}
                  className={`${ui.input} ${styles.inputPad} ${styles.inputPass}`}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  placeholder="Your password"
                  required
                />
                <button
                  type="button"
                  className={styles.eyeBtn}
                  onClick={() => setShowPass((prev) => !prev)}
                  aria-pressed={showPass}
                  aria-label={showPass ? "Hide password" : "Show password"}
                >
                  {showPass ? "Hide" : "Show"}
                </button>
              </div>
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
            <Link to="/forgot-password">Forgot your password?</Link>
          </p>

          <p className={styles.footerText}>
            New student? <Link to="/register">Create an account</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
