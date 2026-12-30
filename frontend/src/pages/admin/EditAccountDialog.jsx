import { useEffect, useRef } from "react";
import CoursePicker from "../../components/CoursePicker";
import { COURSES } from "../../data/courses";
import useFocusTrap from "../../hooks/useFocusTrap";
import ui from "../../styles/ui.module.css";
import dashboard from "../dashboard/Dashboard.module.css";
import styles from "./EditAccountDialog.module.css";

/** Dedicated window for editing one account. */
export default function EditAccountDialog({
  editing,
  isSelf = false,
  busy = false,
  onChange,
  onSubmit,
  onClose,
}) {
  const dialogRef = useRef(null);
  useFocusTrap(dialogRef, Boolean(editing));

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [busy, onClose]);

  if (!editing) return null;

  const patch = (values) => onChange({ ...editing, ...values });

  return (
    <div
      className={styles.overlay}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-title"
        tabIndex={-1}
      >
        <header className={styles.head}>
          <span className={styles.eyebrow}>Edit account</span>
          <h2 id="edit-title" className={styles.title}>
            {editing.username}
          </h2>
          <p className={styles.lead}>Change the details for this account.</p>
        </header>

        <form className={styles.form} onSubmit={onSubmit}>
          <div className={ui.field}>
            <label className={ui.label} htmlFor="edit-name">Display Name</label>
            <input
              id="edit-name"
              className={ui.input}
              value={editing.display_name}
              onChange={(e) => patch({ display_name: e.target.value })}
              autoFocus
              required
            />
          </div>

          <div className={ui.field}>
            <label className={ui.label} htmlFor="edit-email">Email</label>
            <input
              id="edit-email"
              type="email"
              className={ui.input}
              value={editing.email}
              onChange={(e) => patch({ email: e.target.value })}
              required
            />
          </div>

          <div className={styles.row}>
            <div className={ui.field}>
              <label className={ui.label} htmlFor="edit-role">Role</label>
              <select
                id="edit-role"
                className={ui.select}
                value={editing.role}
                onChange={(e) => patch({ role: e.target.value })}
                disabled={isSelf}
              >
                <option value="student">Student</option>
                <option value="consultant">Consultant</option>
                <option value="admin">Admin</option>
              </select>
            </div>

            {editing.role === "student" && (
              <div className={ui.field}>
                <label className={ui.label} htmlFor="edit-course">Course</label>
                <select
                  id="edit-course"
                  className={ui.select}
                  value={editing.course}
                  onChange={(e) => patch({ course: e.target.value })}
                >
                  <option value="">No course</option>
                  {COURSES.map((code) => (
                    <option key={code} value={code}>{code}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {editing.role === "consultant" && (
            <CoursePicker
              idPrefix="edit-advising"
              selected={editing.consultation_courses || []}
              onToggle={(code) => {
                const current = editing.consultation_courses || [];
                patch({
                  consultation_courses: current.includes(code)
                    ? current.filter((item) => item !== code)
                    : [...current, code],
                });
              }}
            />
          )}

          <div className={ui.field}>
            <label className={ui.label} htmlFor="edit-password">New Password (optional)</label>
            <input
              id="edit-password"
              type="password"
              className={ui.input}
              value={editing.password}
              onChange={(e) => patch({ password: e.target.value })}
              autoComplete="new-password"
            />
          </div>

          <label className={dashboard.checkboxRow}>
            <input
              type="checkbox"
              checked={editing.is_active}
              onChange={(e) => patch({ is_active: e.target.checked })}
              disabled={isSelf}
            />
            Active account
          </label>

          {isSelf && (
            <p className={ui.muted}>
              You cannot change the role or the active state of your own account.
              Ask another admin to do it.
            </p>
          )}

          <div className={styles.actions}>
            <button
              type="button"
              className={`${ui.btn} ${ui.btnSecondary}`}
              disabled={busy}
              onClick={onClose}
            >
              Cancel
            </button>
            <button type="submit" className={`${ui.btn} ${ui.btnPrimary}`} disabled={busy}>
              {busy ? "Saving…" : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
