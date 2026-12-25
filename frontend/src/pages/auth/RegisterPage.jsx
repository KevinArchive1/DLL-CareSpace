import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import ui from "../../styles/ui.module.css";
import styles from "./Auth.module.css";

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    username: "",
    email: "",
    display_name: "",
    password: "",
    confirm: "",
  });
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
      await register({
        username: form.username.trim(),
        email: form.email.trim(),
        display_name: form.display_name.trim(),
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
        <h1 className={styles.asideTitle}>Support can start with one step.</h1>
        <p className={styles.asideText}>
          Create a student account to request a counseling appointment and chat with your
          consultant once your visit is confirmed.
        </p>
        <p className={styles.asideNote}>
          Consultant and admin accounts are created by an administrator.
        </p>
      </aside>

      <div className={styles.panel}>
        <div className={`${ui.card} ${styles.formCard}`}>
          <Link to="/" className={styles.backLink}>← Back to public site</Link>
          <h2 className={styles.title}>Student Registration</h2>
          <p className={styles.subtitle}>Sign in with your student ID after registering.</p>

          {error && <div className={ui.alertError} role="alert">{error}</div>}

          <form className={styles.form} onSubmit={handleSubmit}>
            <div className={ui.field}>
              <label className={ui.label} htmlFor="reg-username">Student ID (Username)</label>
              <input
                id="reg-username"
                className={ui.input}
                value={form.username}
                onChange={update("username")}
                autoComplete="username"
                required
              />
            </div>
            <div className={ui.field}>
              <label className={ui.label} htmlFor="reg-name">Display Name</label>
              <input
                id="reg-name"
                className={ui.input}
                value={form.display_name}
                onChange={update("display_name")}
                required
              />
            </div>
            <div className={ui.field}>
              <label className={ui.label} htmlFor="reg-email">Email</label>
              <input
                id="reg-email"
                type="email"
                className={ui.input}
                value={form.email}
                onChange={update("email")}
                autoComplete="email"
                required
              />
            </div>
            <div className={ui.field}>
              <label className={ui.label} htmlFor="reg-password">Password</label>
              <input
                id="reg-password"
                type="password"
                className={ui.input}
                value={form.password}
                onChange={update("password")}
                autoComplete="new-password"
                required
              />
            </div>
            <div className={ui.field}>
              <label className={ui.label} htmlFor="reg-confirm">Confirm Password</label>
              <input
                id="reg-confirm"
                type="password"
                className={ui.input}
                value={form.confirm}
                onChange={update("confirm")}
                autoComplete="new-password"
                required
              />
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
