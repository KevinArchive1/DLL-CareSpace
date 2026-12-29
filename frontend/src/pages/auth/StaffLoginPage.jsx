import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Icon from "../../components/Icon";
import { useAuth } from "../../context/AuthContext";
import ui from "../../styles/ui.module.css";
import styles from "./StaffLogin.module.css";

const STAFF_ROLES = ["consultant", "admin"];

export default function StaffLoginPage() {
  const { login, logout } = useAuth();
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
      const profile = await login(username.trim(), password);
      if (!STAFF_ROLES.includes(profile.role)) {
        await logout();
        setError("This sign-in is for consultants and admins. Use the student sign-in instead.");
        return;
      }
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
        <div className={styles.asideLines} aria-hidden="true" />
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

          <span className={styles.emblem}>
            <Icon name="staff-badge" size={34} />
          </span>
          <p className={styles.kicker}>Staff portal</p>
          <h1 className={styles.asideTitle}>Sign in for consultants and admins.</h1>
          <p className={styles.asideText}>
            Manage appointments, read student messages, and keep care on track. Student accounts
            use the student sign-in.
          </p>

          <ul className={styles.perks}>
            <li><Icon name="calendar" size={16} /> See your schedule at a glance</li>
            <li><Icon name="chat" size={16} /> Reply to students in one place</li>
            <li><Icon name="shield" size={16} /> Admin tools stay with admins</li>
          </ul>
        </div>
      </aside>

      <div className={styles.panel}>
        <div className={styles.card}>
          <Link to="/" className={styles.backLink}>← Back to public site</Link>
          <span className={styles.tag}>
            <Icon name="staff-badge" size={15} />
            Consultant / Admin
          </span>
          <h2 className={styles.title}>Staff Sign In</h2>
          <p className={styles.subtitle}>
            Use the account your administrator made for you.
          </p>

          {error && <div className={ui.alertError} role="alert">{error}</div>}

          <form className={styles.form} onSubmit={handleSubmit}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="staff-username">Staff username</label>
              <div className={styles.inputWrap}>
                <span className={styles.inputIcon}><Icon name="user" size={17} /></span>
                <input
                  id="staff-username"
                  className={`${ui.input} ${styles.inputPad}`}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  autoCapitalize="none"
                  placeholder="Your staff username"
                  required
                />
              </div>
            </div>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="staff-password">Password</label>
              <div className={styles.inputWrap}>
                <span className={styles.inputIcon}><Icon name="lock" size={17} /></span>
                <input
                  id="staff-password"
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
              className={`${ui.btn} ${styles.submit}`}
              disabled={submitting}
            >
              {submitting ? "Signing in..." : "Sign In to Staff Portal"}
            </button>
          </form>

          <p className={styles.footerText}>
            Student? <Link to="/login">Use the student sign-in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
