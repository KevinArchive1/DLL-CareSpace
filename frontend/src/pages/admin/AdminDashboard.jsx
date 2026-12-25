import { useCallback, useEffect, useState } from "react";
import { adminApi, bookingApi } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import ui from "../../styles/ui.module.css";
import { formatDateTime, statusBadgeClass, STATUS_LABELS } from "../../utils/format";
import dashboard from "../dashboard/Dashboard.module.css";
import styles from "./AdminDashboard.module.css";

const EMPTY_CREATE = {
  username: "",
  email: "",
  display_name: "",
  role: "student",
  password: "",
};

export default function AdminDashboard() {
  const { user } = useAuth();
  const [accounts, setAccounts] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState(EMPTY_CREATE);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [accountList, appointmentList] = await Promise.all([
        adminApi.getAccounts(roleFilter ? { role: roleFilter } : undefined),
        bookingApi.getAppointments(statusFilter ? { status: statusFilter } : undefined),
      ]);
      setAccounts(accountList);
      setAppointments(appointmentList);
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }, [roleFilter, statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const notice = (text) => {
    setMessage(text);
    setError("");
  };

  const handleCreate = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await adminApi.createAccount(createForm);
      setCreateForm(EMPTY_CREATE);
      setShowCreate(false);
      notice("Account created.");
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const startEdit = (account) => {
    setEditing({
      id: account.id,
      display_name: account.display_name || "",
      email: account.email || "",
      role: account.role,
      is_active: account.is_active,
      password: "",
    });
    setShowCreate(false);
  };

  const handleUpdate = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const payload = {
        display_name: editing.display_name,
        email: editing.email,
        role: editing.role,
        is_active: editing.is_active,
      };
      if (editing.password) payload.password = editing.password;
      await adminApi.updateAccount(editing.id, payload);
      setEditing(null);
      notice("Account updated.");
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDeactivate = async (account) => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await adminApi.deactivateAccount(account.id);
      notice(`${account.username} deactivated.`);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className={dashboard.pageHead}>
        <div>
          <h1 className={dashboard.pageTitle}>Welcome, {user?.display_name || user?.username}</h1>
          <p className={dashboard.pageLead}>
            Manage accounts and review all appointments across DLL carespace.
          </p>
        </div>
        <button
          type="button"
          className={`${ui.btn} ${ui.btnPrimary}`}
          onClick={() => {
            setShowCreate((prev) => !prev);
            setEditing(null);
          }}
        >
          {showCreate ? "Close Form" : "Create Account"}
        </button>
      </div>

      {error && <div className={ui.alertError} role="alert">{error}</div>}
      {message && <div className={ui.alertSuccess} role="status">{message}</div>}

      <div className={styles.columns}>
        <section className={`${ui.card} ${dashboard.sectionCard}`}>
          <div className={styles.sectionHeadRow}>
            <h2>Accounts ({accounts.length})</h2>
            <select
              aria-label="Filter accounts by role"
              className={`${ui.select} ${styles.filterSelect}`}
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
            >
              <option value="">All roles</option>
              <option value="student">Students</option>
              <option value="consultant">Consultants</option>
              <option value="admin">Admins</option>
            </select>
          </div>

          {showCreate && (
            <form className={styles.inlineForm} onSubmit={handleCreate}>
              <div className={ui.field}>
                <label className={ui.label} htmlFor="new-username">Username / Student ID</label>
                <input
                  id="new-username"
                  className={ui.input}
                  value={createForm.username}
                  onChange={(e) => setCreateForm({ ...createForm, username: e.target.value })}
                  required
                />
              </div>
              <div className={ui.field}>
                <label className={ui.label} htmlFor="new-name">Display Name</label>
                <input
                  id="new-name"
                  className={ui.input}
                  value={createForm.display_name}
                  onChange={(e) => setCreateForm({ ...createForm, display_name: e.target.value })}
                  required
                />
              </div>
              <div className={ui.field}>
                <label className={ui.label} htmlFor="new-email">Email</label>
                <input
                  id="new-email"
                  type="email"
                  className={ui.input}
                  value={createForm.email}
                  onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                  required
                />
              </div>
              <div className={ui.field}>
                <label className={ui.label} htmlFor="new-role">Role</label>
                <select
                  id="new-role"
                  className={ui.select}
                  value={createForm.role}
                  onChange={(e) => setCreateForm({ ...createForm, role: e.target.value })}
                >
                  <option value="student">Student</option>
                  <option value="consultant">Consultant</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <div className={ui.field}>
                <label className={ui.label} htmlFor="new-password">Temporary Password</label>
                <input
                  id="new-password"
                  type="password"
                  className={ui.input}
                  value={createForm.password}
                  onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                  autoComplete="new-password"
                  required
                />
              </div>
              <div className={styles.formActions}>
                <button
                  type="submit"
                  className={`${ui.btn} ${ui.btnPrimary} ${dashboard.smallBtn}`}
                  disabled={busy}
                >
                  Save Account
                </button>
              </div>
            </form>
          )}

          {editing && (
            <form className={styles.inlineForm} onSubmit={handleUpdate}>
              <div className={ui.field}>
                <label className={ui.label} htmlFor="edit-name">Display Name</label>
                <input
                  id="edit-name"
                  className={ui.input}
                  value={editing.display_name}
                  onChange={(e) => setEditing({ ...editing, display_name: e.target.value })}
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
                  onChange={(e) => setEditing({ ...editing, email: e.target.value })}
                  required
                />
              </div>
              <div className={ui.field}>
                <label className={ui.label} htmlFor="edit-role">Role</label>
                <select
                  id="edit-role"
                  className={ui.select}
                  value={editing.role}
                  onChange={(e) => setEditing({ ...editing, role: e.target.value })}
                >
                  <option value="student">Student</option>
                  <option value="consultant">Consultant</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <div className={ui.field}>
                <label className={ui.label} htmlFor="edit-password">New Password (optional)</label>
                <input
                  id="edit-password"
                  type="password"
                  className={ui.input}
                  value={editing.password}
                  onChange={(e) => setEditing({ ...editing, password: e.target.value })}
                  autoComplete="new-password"
                />
              </div>
              <label className={dashboard.checkboxRow}>
                <input
                  type="checkbox"
                  checked={editing.is_active}
                  onChange={(e) => setEditing({ ...editing, is_active: e.target.checked })}
                />
                Active account
              </label>
              <div className={styles.formActions}>
                <button
                  type="submit"
                  className={`${ui.btn} ${ui.btnPrimary} ${dashboard.smallBtn}`}
                  disabled={busy}
                >
                  Save Changes
                </button>
                <button
                  type="button"
                  className={`${ui.btn} ${ui.btnSecondary} ${dashboard.smallBtn}`}
                  onClick={() => setEditing(null)}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className={dashboard.tableWrap}>
            <table className={dashboard.table}>
              <thead>
                <tr>
                  <th>Username</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {accounts.map((account) => (
                  <tr key={account.id}>
                    <td data-label="Username">{account.username}</td>
                    <td data-label="Name">{account.display_name}</td>
                    <td data-label="Email">{account.email}</td>
                    <td data-label="Role">
                      <span className={styles.roleTag}>{account.role}</span>
                    </td>
                    <td data-label="Status">
                      <span className={`${styles.roleTag} ${account.is_active ? "" : styles.inactiveTag}`}>
                        {account.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td data-label="Actions">
                      <div className={dashboard.tableActions}>
                        <button
                          type="button"
                          className={`${ui.btn} ${ui.btnSecondary} ${dashboard.smallBtn}`}
                          onClick={() => startEdit(account)}
                        >
                          Edit
                        </button>
                        {account.is_active && account.id !== user?.id ? (
                          <button
                            type="button"
                            className={`${ui.btn} ${ui.btnSecondary} ${dashboard.smallBtn}`}
                            disabled={busy}
                            onClick={() => handleDeactivate(account)}
                          >
                            Deactivate
                          </button>
                        ) : !account.is_active ? (
                          <button
                            type="button"
                            className={`${ui.btn} ${ui.btnSecondary} ${dashboard.smallBtn}`}
                            disabled={busy}
                            onClick={async () => {
                              setBusy(true);
                              try {
                                await adminApi.updateAccount(account.id, { is_active: true });
                                notice(`${account.username} reactivated.`);
                                await load();
                              } catch (err) {
                                setError(err.message);
                              } finally {
                                setBusy(false);
                              }
                            }}
                          >
                            Reactivate
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {accounts.length === 0 && <p className={ui.empty}>No accounts match this filter.</p>}
          </div>
        </section>

        <section className={`${ui.card} ${dashboard.sectionCard}`}>
          <div className={styles.sectionHeadRow}>
            <h2>Appointments Overview ({appointments.length})</h2>
            <select
              aria-label="Filter appointments by status"
              className={`${ui.select} ${styles.filterSelect}`}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All statuses</option>
              <option value="pending">Pending</option>
              <option value="confirmed">Confirmed</option>
              <option value="cancelled">Cancelled</option>
              <option value="completed">Completed</option>
            </select>
          </div>
          <div className={dashboard.tableWrap}>
            <table className={dashboard.table}>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Consultant</th>
                  <th>Visit At</th>
                  <th>Status</th>
                  <th>Topic</th>
                </tr>
              </thead>
              <tbody>
                {appointments.map((appointment) => (
                  <tr key={appointment.id}>
                    <td data-label="Student">{appointment.student_name}</td>
                    <td data-label="Consultant">{appointment.consultant_name}</td>
                    <td data-label="Visit At">{formatDateTime(appointment.visit_at)}</td>
                    <td data-label="Status">
                      <span className={statusBadgeClass(appointment.status)}>
                        {STATUS_LABELS[appointment.status] || appointment.status}
                      </span>
                    </td>
                    <td data-label="Topic">{appointment.topic || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {appointments.length === 0 && (
              <p className={ui.empty}>No appointments match this filter.</p>
            )}
          </div>
          <p className={ui.muted}>
            Admin view is read-only. Only the assigned student and consultant can act on or chat
            in an appointment.
          </p>
        </section>
      </div>
    </div>
  );
}
