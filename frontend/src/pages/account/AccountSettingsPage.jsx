import { useState } from "react";
import { Link } from "react-router-dom";
import { authApi } from "../../api/client";
import Icon from "../../components/Icon";
import { useAuth } from "../../context/AuthContext";
import ui from "../../styles/ui.module.css";
import dashboard from "../dashboard/Dashboard.module.css";
import styles from "./ChangePassword.module.css";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Signed-in students and consultants edit their own display name and email. */
export default function AccountSettingsPage() {
  const { user, updateUser } = useAuth();
  const [name, setName] = useState(user?.display_name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  const dirty =
    name.trim() !== (user?.display_name || "") || email.trim() !== (user?.email || "");

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    const cleanName = name.trim();
    const cleanEmail = email.trim();
    if (!EMAIL_PATTERN.test(cleanEmail)) {
      setError("Type a valid email address.");
      return;
    }
    setSaving(true);
    try {
      const updated = await authApi.updateMe({
        display_name: cleanName,
        email: cleanEmail,
      });
      updateUser(updated);
      // Show the saved values on the next load of the session.
      setName(cleanName);
      setEmail(cleanEmail);
      setMessage("Your account details were saved.");
    } catch (err) {
      setError(err.message || "Unable to save your details.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={styles.page}>
      <div className={dashboard.pageHead}>
        <div>
          <span className={styles.eyebrow}>Account</span>
          <h1 className={dashboard.pageTitle}>Account settings</h1>
          <p className={dashboard.pageLead}>
            Change the name and email on your account. Your username stays the same.
          </p>
        </div>
        {user?.role === "student" && (
          <Link to="/book" className={`${ui.btn} ${ui.btnSecondary}`}>
            Request an Appointment
          </Link>
        )}
      </div>

      <div className={styles.columns}>
        <section className={`${ui.card} ${styles.card}`}>
          {message && (
            <div className={ui.alertSuccess} role="status">
              {message}
            </div>
          )}
          <form className={styles.form} onSubmit={handleSubmit}>
            {error && (
              <div className={ui.alertError} role="alert">
                {error}
              </div>
            )}

            <div className={ui.field}>
              <label className={ui.label} htmlFor="account-name">
                Display name
              </label>
              <input
                id="account-name"
                className={ui.input}
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={150}
                required
              />
              <span className={ui.muted}>
                Consultants and students see this name on appointments and chat.
              </span>
            </div>

            <div className={ui.field}>
              <label className={ui.label} htmlFor="account-email">
                Email
              </label>
              <input
                id="account-email"
                type="email"
                className={ui.input}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                maxLength={254}
                required
              />
            </div>

            <div className={styles.actions}>
              <Link to="/dashboard" className={`${ui.btn} ${ui.btnSecondary}`}>
                Back to Dashboard
              </Link>
              <button
                type="submit"
                className={`${ui.btn} ${ui.btnPrimary}`}
                disabled={saving || !dirty}
              >
                <Icon name="check" size={17} />
                {saving ? "Saving..." : "Save changes"}
              </button>
            </div>
          </form>
        </section>

        <aside className={styles.side}>
          <section className={`${ui.card} ${styles.infoCard}`}>
            <h2 className={styles.infoTitle}>
              <Icon name="user" size={16} /> Good to know
            </h2>
            <ul className={styles.infoList}>
              <li>Your display name shows on your appointments.</li>
              <li>Your username is set by the admin and cannot be changed here.</li>
              <li>Your course is managed by the admin.</li>
              <li>
                <Link to="/account/password">Change your password</Link> on a separate page.
              </li>
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
