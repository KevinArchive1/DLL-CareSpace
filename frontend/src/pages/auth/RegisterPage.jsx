import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Icon from "../../components/Icon";
import { useAuth } from "../../context/AuthContext";
import { COURSES } from "../../data/courses";
import ui from "../../styles/ui.module.css";
import styles from "./Auth.module.css";

const STEPS = [
  { icon: "user", label: "Create your student account" },
  { icon: "calendar", label: "Request a consultation" },
  { icon: "chat", label: "Chat with your consultant" },
];

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    username: "",
    first_name: "",
    last_name: "",
    course: "",
    email: "",
    password: "",
    confirm: "",
  });
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const update = (field) => (event) =>
    setForm((prev) => ({ ...prev, [field]: event.target.value }));

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    if (form.password !== form.confirm) {
      setError("Passwords do not match.");
      return;
    }
    setSubmitting(true);
    try {
      const first = form.first_name.trim();
      const last = form.last_name.trim();
      await register({
        username: form.username.trim(),
        email: form.email.trim(),
        first_name: first,
        last_name: last,
        display_name: `${first} ${last}`.trim(),
        course: form.course,
        password: form.password,
      });
      navigate("/login", { state: { registered: true } });
    } catch (err) {
      setError(err.message || "Unable to create account.");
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
          <h1 className={styles.asideTitle}>Support can start with one step.</h1>
          <p className={styles.asideText}>
            Create a student account to request a counseling appointment and chat with your
            consultant once your visit is confirmed.
          </p>
          <ul className={styles.chips}>
            {STEPS.map((step) => (
              <li key={step.label} className={styles.chip}>
                <Icon name={step.icon} size={15} />
                {step.label}
              </li>
            ))}
          </ul>
          <figure className={styles.art}>
            <img
              src="/assets/images/auth-register.jpg"
              alt="A student walks up soft steps to a bright archway while a penguin waves."
              width="1000"
              height="743"
              loading="lazy"
            />
          </figure>
        </div>
      </aside>

      <div className={styles.panel}>
        <div className={styles.card}>
          <Link to="/" className={styles.backLink}>← Back to public site</Link>
          <h2 className={styles.title}>Student Registration</h2>
          <p className={styles.subtitle}>Sign in with your student ID after registering.</p>

          {error && <div className={ui.alertError} role="alert">{error}</div>}

          <form className={styles.form} onSubmit={handleSubmit}>
            <h3 className={styles.groupTitle}>Your account</h3>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="reg-username">Student ID (Username)</label>
              <div className={styles.inputWrap}>
                <span className={styles.inputIcon}><Icon name="user" size={17} /></span>
                <input
                  id="reg-username"
                  className={`${ui.input} ${styles.inputPad}`}
                  value={form.username}
                  onChange={update("username")}
                  autoComplete="username"
                  autoCapitalize="none"
                  placeholder="e.g. 2024-00123"
                  required
                />
              </div>
            </div>
            <div className={styles.nameRow}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="reg-first">First Name</label>
                <div className={styles.inputWrap}>
                  <span className={styles.inputIcon}><Icon name="user" size={17} /></span>
                  <input
                    id="reg-first"
                    className={`${ui.input} ${styles.inputPad}`}
                    value={form.first_name}
                    onChange={update("first_name")}
                    autoComplete="given-name"
                    placeholder="First name"
                    required
                  />
                </div>
              </div>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="reg-last">Last Name</label>
                <div className={styles.inputWrap}>
                  <span className={styles.inputIcon}><Icon name="user" size={17} /></span>
                  <input
                    id="reg-last"
                    className={`${ui.input} ${styles.inputPad}`}
                    value={form.last_name}
                    onChange={update("last_name")}
                    autoComplete="family-name"
                    placeholder="Last name"
                    required
                  />
                </div>
              </div>
            </div>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="reg-course">Course</label>
              <select
                id="reg-course"
                className={ui.select}
                value={form.course}
                onChange={update("course")}
                required
              >
                <option value="" disabled>Select your course</option>
                {COURSES.map((code) => (
                  <option key={code} value={code}>{code}</option>
                ))}
              </select>
            </div>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="reg-email">Email</label>
              <div className={styles.inputWrap}>
                <span className={styles.inputIcon}><Icon name="mail" size={17} /></span>
                <input
                  id="reg-email"
                  type="email"
                  className={`${ui.input} ${styles.inputPad}`}
                  value={form.email}
                  onChange={update("email")}
                  autoComplete="email"
                  autoCapitalize="none"
                  placeholder="you@school.edu"
                  required
                />
              </div>
            </div>

            <h3 className={styles.groupTitle}>Keep it safe</h3>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="reg-password">Password</label>
              <div className={styles.inputWrap}>
                <span className={styles.inputIcon}><Icon name="lock" size={17} /></span>
                <input
                  id="reg-password"
                  type={showPass ? "text" : "password"}
                  className={`${ui.input} ${styles.inputPad} ${styles.inputPass}`}
                  value={form.password}
                  onChange={update("password")}
                  autoComplete="new-password"
                  minLength={8}
                  placeholder="At least 8 characters"
                  required
                />
                <button
                  type="button"
                  className={styles.eyeBtn}
                  onClick={() => setShowPass((prev) => !prev)}
                  aria-pressed={showPass}
                  aria-label={showPass ? "Hide passwords" : "Show passwords"}
                >
                  {showPass ? "Hide" : "Show"}
                </button>
              </div>
              <p className={styles.hint}>Use 8 characters or more. Only you know this password.</p>
            </div>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="reg-confirm">Confirm Password</label>
              <div className={styles.inputWrap}>
                <span className={styles.inputIcon}><Icon name="lock" size={17} /></span>
                <input
                  id="reg-confirm"
                  type={showPass ? "text" : "password"}
                  className={`${ui.input} ${styles.inputPad}`}
                  value={form.confirm}
                  onChange={update("confirm")}
                  autoComplete="new-password"
                  placeholder="Type your password again"
                  required
                />
              </div>
            </div>
            <button
              type="submit"
              className={`${ui.btn} ${ui.btnPrimary} ${styles.submit}`}
              disabled={submitting}
            >
              {submitting ? "Creating account..." : "Create Account"}
            </button>
          </form>

          <p className={styles.footerText}>
            Already have an account? <Link to="/login">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
