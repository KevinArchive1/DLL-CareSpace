import { useCallback, useRef, useState } from "react";
import { adminApi, bookingApi } from "../../api/client";
import ConfirmDialog from "../../components/ConfirmDialog";
import CoursePicker from "../../components/CoursePicker";
import Icon from "../../components/Icon";
import Pagination from "../../components/Pagination";
import StateMessage from "../../components/StateMessage";
import useLiveData from "../../hooks/useLiveData";
import usePagination from "../../hooks/usePagination";
import { useAuth } from "../../context/AuthContext";
import { COURSES } from "../../data/courses";
import ui from "../../styles/ui.module.css";
import {
  buildTimeSlots,
  formatClock,
  formatDateTime,
  statusBadgeClass,
  STATUS_LABELS,
} from "../../utils/format";
import dashboard from "../dashboard/Dashboard.module.css";
import EditAccountDialog from "./EditAccountDialog";
import styles from "./AdminDashboard.module.css";

const CLOCK_CHOICES = buildTimeSlots("05:00", "22:00");

const ROLE_TAG_CLASS = {
  student: "roleStudent",
  consultant: "roleConsultant",
  admin: "roleAdmin",
};

const ACTION_LABELS = {
  account_created: "Account created",
  account_updated: "Account updated",
  account_deactivated: "Account deactivated",
  office_hours_updated: "Office hours updated",
  password_reset: "Password reset",
};

const ROLE_LABELS = {
  student: "Student",
  consultant: "Consultant",
  admin: "Admin",
};

const HOUR_MS = 60 * 60 * 1000;

const waitingHours = (createdAt) =>
  createdAt ? (Date.now() - new Date(createdAt).getTime()) / HOUR_MS : 0;

/* "waiting 5 h" or "waiting 2 d" for a request that nobody answered yet. */
function waitingLabel(createdAt) {
  const hours = waitingHours(createdAt);
  if (hours < 1) return "waiting under 1 h";
  if (hours < 24) return `waiting ${Math.floor(hours)} h`;
  return `waiting ${Math.floor(hours / 24)} d`;
}

const EMPTY_CREATE = {
  username: "",
  email: "",
  display_name: "",
  role: "student",
  course: "",
  consultation_courses: [],
  password: "",
};

/* Courses a consultant advises on, or a dash when none are picked. */
function advisingLabel(list) {
  return Array.isArray(list) && list.length > 0 ? list.join(", ") : "\u2014";
}

export default function AdminDashboard() {
  const { user } = useAuth();
  const [accounts, setAccounts] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [summaryAccounts, setSummaryAccounts] = useState([]);
  const [summaryAppointments, setSummaryAppointments] = useState([]);
  const [activity, setActivity] = useState([]);
  const [passwordRequests, setPasswordRequests] = useState([]);
  // The request the admin opens to set a new password.
  const [resetTarget, setResetTarget] = useState(null);
  const [newPassword, setNewPassword] = useState("");
  const [dismissTarget, setDismissTarget] = useState(null);
  const [roleFilter, setRoleFilter] = useState("");
  const [accountQuery, setAccountQuery] = useState("");
  const [visitQuery, setVisitQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState(EMPTY_CREATE);
  const [editing, setEditing] = useState(null);
  const [hours, setHours] = useState({
    open_time: "07:00",
    close_time: "17:00",
    hasBreak: false,
    break_start: "12:00",
    break_end: "13:00",
  });
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [deactivateTarget, setDeactivateTarget] = useState(null);
  const [saveTarget, setSaveTarget] = useState(null);
  const [confirmError, setConfirmError] = useState("");
  const hoursDirty = useRef(false);

  const load = useCallback(async (silent = false) => {
    try {
      const [
        accountList,
        appointmentList,
        bookingWindow,
        allAccounts,
        allAppointments,
        activityList,
        requestList,
      ] = await Promise.all([
        adminApi.getAccounts(roleFilter ? { role: roleFilter } : undefined),
        bookingApi.getAppointments(statusFilter ? { status: statusFilter } : undefined),
        bookingApi.getBookingWindow(),
        roleFilter ? adminApi.getAccounts() : Promise.resolve(null),
        statusFilter ? bookingApi.getAppointments() : Promise.resolve(null),
        adminApi.getActivity(),
        adminApi.getPasswordRequests(),
      ]);
      setAccounts(accountList);
      setActivity(activityList || []);
      setPasswordRequests(requestList || []);
      setAppointments(appointmentList);
      setSummaryAccounts(allAccounts || accountList);
      setSummaryAppointments(allAppointments || appointmentList);
      // Do not replace office hour values while the admin is editing them.
      if (!hoursDirty.current) {
        setHours({
          open_time: String(bookingWindow.open_time).slice(0, 5),
          close_time: String(bookingWindow.close_time).slice(0, 5),
          hasBreak: Boolean(bookingWindow.break_start && bookingWindow.break_end),
          break_start: bookingWindow.break_start
            ? String(bookingWindow.break_start).slice(0, 5)
            : "12:00",
          break_end: bookingWindow.break_end
            ? String(bookingWindow.break_end).slice(0, 5)
            : "13:00",
        });
      }
      if (!silent) setError("");
    } catch (err) {
      if (!silent) setError(err.message);
    }
  }, [roleFilter, statusFilter]);

  const { loading, reload } = useLiveData(load, 8000);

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
      await adminApi.createAccount({
        ...createForm,
        course: createForm.role === "student" ? createForm.course : "",
        consultation_courses:
          createForm.role === "consultant" ? createForm.consultation_courses : [],
      });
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

  // Search the account rows that the role filter already returned.
  const query = accountQuery.trim().toLowerCase();
  const visibleAccounts = query
    ? accounts.filter((account) =>
        [account.username, account.display_name, account.email].some((value) =>
          String(value || "").toLowerCase().includes(query)
        )
      )
    : accounts;

  // Search the visit rows that the status filter already returned.
  const visitSearch = visitQuery.trim().toLowerCase();
  const visibleAppointments = visitSearch
    ? appointments.filter((appointment) =>
        [appointment.student_name, appointment.consultant_name, appointment.topic].some((value) =>
          String(value || "").toLowerCase().includes(visitSearch)
        )
      )
    : appointments;

  const accountPager = usePagination(visibleAccounts, 5, `${roleFilter}|${accountQuery}`);
  const passwordPager = usePagination(passwordRequests, 5);
  const activityPager = usePagination(activity, 5);
  const visitPager = usePagination(visibleAppointments, 5, `${statusFilter}|${visitQuery}`);
  const initialError =
    !loading && Boolean(error) && accounts.length === 0 && appointments.length === 0;

  // Requests that waited more than a day. The admin answers these first.
  const lateRequests = summaryAppointments.filter(
    (appointment) =>
      appointment.status === "pending" && waitingHours(appointment.created_at) > 24
  );

  const startEdit = (account) => {
    setEditing({
      id: account.id,
      username: account.username,
      display_name: account.display_name || "",
      email: account.email || "",
      role: account.role,
      course: account.course || "",
      consultation_courses: account.consultation_courses || [],
      is_active: account.is_active,
      originalRole: account.role,
      originalActive: account.is_active,
      password: "",
    });
    setShowCreate(false);
  };

  const saveAccount = async (payload, inWindow = false) => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await adminApi.updateAccount(editing.id, payload);
      setEditing(null);
      setSaveTarget(null);
      notice("Account updated.");
      await load();
    } catch (err) {
      if (inWindow) setConfirmError(err.message);
      else setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleUpdate = async (event) => {
    event.preventDefault();
    const payload = {
      display_name: editing.display_name,
      email: editing.email,
      role: editing.role,
      course: editing.role === "student" ? editing.course : "",
      consultation_courses:
        editing.role === "consultant" ? editing.consultation_courses : [],
      is_active: editing.is_active,
    };
    if (editing.password) payload.password = editing.password;

    // A role change or a switch to inactive changes what the person can do.
    const changes = [];
    if (editing.role !== editing.originalRole) {
      changes.push(`Role changes from ${editing.originalRole} to ${editing.role}.`);
    }
    if (editing.originalActive && !editing.is_active) {
      changes.push("The account can no longer sign in.");
    }
    // The server stops an admin from demoting or deactivating the own account.
    if (changes.length > 0 && editing.id !== user?.id) {
      setError("");
      setMessage("");
      setConfirmError("");
      setSaveTarget({
        username: editing.username,
        lead: changes.join(" "),
        payload,
      });
      return;
    }
    await saveAccount(payload);
  };

  const handleSaveHours = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    if (hours.open_time >= hours.close_time) {
      setError("Closing time must be after opening time.");
      return;
    }
    if (hours.hasBreak) {
      if (hours.break_start >= hours.break_end) {
        setError("The lunch break must end after it starts.");
        return;
      }
      if (hours.break_start < hours.open_time || hours.break_end > hours.close_time) {
        setError("The lunch break must be inside the office hours.");
        return;
      }
    }
    setBusy(true);
    try {
      const saved = await bookingApi.updateBookingWindow({
        open_time: hours.open_time,
        close_time: hours.close_time,
        break_start: hours.hasBreak ? hours.break_start : null,
        break_end: hours.hasBreak ? hours.break_end : null,
      });
      setHours({
        open_time: String(saved.open_time).slice(0, 5),
        close_time: String(saved.close_time).slice(0, 5),
        hasBreak: Boolean(saved.break_start && saved.break_end),
        break_start: saved.break_start ? String(saved.break_start).slice(0, 5) : "12:00",
        break_end: saved.break_end ? String(saved.break_end).slice(0, 5) : "13:00",
      });
      hoursDirty.current = false;
      notice("Office hours saved.");
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const deactivateAccount = async (account) => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await adminApi.deactivateAccount(account.id);
      setDeactivateTarget(null);
      notice(`${account.username} deactivated.`);
      await load();
    } catch (err) {
      setConfirmError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const applyNewPassword = async () => {
    setBusy(true);
    setConfirmError("");
    try {
      const reply = await adminApi.setPasswordRequestPassword(
        resetTarget.id,
        newPassword
      );
      setResetTarget(null);
      setNewPassword("");
      notice(reply?.detail || "New password saved.");
      await load();
    } catch (err) {
      setConfirmError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const dismissRequest = async () => {
    setBusy(true);
    setConfirmError("");
    try {
      await adminApi.dismissPasswordRequest(dismissTarget.id);
      setDismissTarget(null);
      notice("Request dismissed.");
      await load();
    } catch (err) {
      setConfirmError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const students = summaryAccounts.filter((a) => a.role === "student");
  const consultants = summaryAccounts.filter((a) => a.role === "consultant");
  const activeAccounts = summaryAccounts.filter((a) => a.is_active);
  const activeConsultants = consultants.filter((a) => a.is_active);
  const studentsWithCourse = students.filter((a) => a.course).length;
  const pendingCount = summaryAppointments.filter((a) => a.status === "pending").length;
  const confirmedCount = summaryAppointments.filter((a) => a.status === "confirmed").length;

  return (
    <div>
      <div className={dashboard.pageHead}>
        <div>
          <div className={dashboard.titleRow}>
            <h1 className={dashboard.pageTitle}>
              Welcome, {user?.display_name || user?.username}
            </h1>
            <span className={dashboard.rolePill}>Administrator</span>
          </div>
          <p className={dashboard.pageLead}>
            Manage accounts and review all appointments across DLL carespace.
          </p>
        </div>
        <button
          type="button"
          className={`${ui.btn} ${ui.btnPrimary}`}
          aria-expanded={showCreate}
          onClick={() => {
            setShowCreate((prev) => !prev);
            setEditing(null);
          }}
        >
          {showCreate ? "Close Form" : "Create Account"}
        </button>
      </div>

      {error && !initialError && <div className={ui.alertError} role="alert">{error}</div>}
      {message && <div className={ui.alertSuccess} role="status">{message}</div>}

      {loading ? (
        <div className={ui.card}>
          <StateMessage kind="loading" title="Loading the admin dashboard..." />
        </div>
      ) : initialError ? (
        <div className={ui.card}>
          <StateMessage
            kind="error"
            title="We could not load the admin dashboard."
            hint={error}
            onRetry={reload}
          />
        </div>
      ) : (
        <>
      <div className={dashboard.stats}>
        <div className={dashboard.statCard}>
          <span className={dashboard.statIcon}><Icon name="staff-badge" size={20} /></span>
          <div className={dashboard.statBody}>
            <span className={dashboard.statValue}>{summaryAccounts.length}</span>
            <span className={dashboard.statLabel}>Accounts</span>
            <span className={dashboard.statNote}>{activeAccounts.length} active</span>
          </div>
        </div>
        <div className={`${dashboard.statCard} ${dashboard.statSage}`}>
          <span className={dashboard.statIcon}><Icon name="user" size={20} /></span>
          <div className={dashboard.statBody}>
            <span className={dashboard.statValue}>{students.length}</span>
            <span className={dashboard.statLabel}>Students</span>
            <span className={dashboard.statNote}>{studentsWithCourse} with a course</span>
          </div>
        </div>
        <div className={`${dashboard.statCard} ${dashboard.statCream}`}>
          <span className={dashboard.statIcon}><Icon name="chat" size={20} /></span>
          <div className={dashboard.statBody}>
            <span className={dashboard.statValue}>{consultants.length}</span>
            <span className={dashboard.statLabel}>Consultants</span>
            <span className={dashboard.statNote}>{activeConsultants.length} active</span>
          </div>
        </div>
        <div className={`${dashboard.statCard} ${dashboard.statNavy}`}>
          <span className={dashboard.statIcon}><Icon name="calendar" size={20} /></span>
          <div className={dashboard.statBody}>
            <span className={dashboard.statValue}>{pendingCount}</span>
            <span className={dashboard.statLabel}>Pending requests</span>
            <span className={dashboard.statNote}>{confirmedCount} confirmed</span>
          </div>
        </div>
      </div>

      <div className={styles.columns}>
        <section className={`${ui.card} ${dashboard.sectionCard}`}>
          <div className={styles.sectionHeadRow}>
            <h2>
              Accounts <span className={dashboard.countPill}>{visibleAccounts.length}</span>
              {query && visibleAccounts.length !== accounts.length && (
                <span className={dashboard.statNote}> of {accounts.length}</span>
              )}
            </h2>
            <div className={styles.filterRow}>
              <input
                type="search"
                className={`${ui.input} ${styles.searchInput}`}
                value={accountQuery}
                onChange={(e) => setAccountQuery(e.target.value)}
                placeholder="Search username, name or email"
                aria-label="Search accounts by username, name or email"
              />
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
          </div>

          {showCreate && (
            <form className={styles.inlineForm} onSubmit={handleCreate}>
              <h3 className={styles.formTitle}>New account</h3>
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
              {createForm.role === "consultant" && (
                <div className={styles.formWide}>
                  <CoursePicker
                    idPrefix="create-advising"
                    selected={createForm.consultation_courses}
                    onToggle={(code) =>
                      setCreateForm((prev) => ({
                        ...prev,
                        consultation_courses: prev.consultation_courses.includes(code)
                          ? prev.consultation_courses.filter((item) => item !== code)
                          : [...prev.consultation_courses, code],
                      }))
                    }
                  />
                </div>
              )}
              {createForm.role === "student" && (
                <div className={ui.field}>
                  <label className={ui.label} htmlFor="new-course">Course</label>
                  <select
                    id="new-course"
                    className={ui.select}
                    value={createForm.course}
                    onChange={(e) => setCreateForm({ ...createForm, course: e.target.value })}
                  >
                    <option value="">No course</option>
                    {COURSES.map((code) => (
                      <option key={code} value={code}>{code}</option>
                    ))}
                  </select>
                </div>
              )}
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

          <div className={dashboard.tableWrap}>
            <table className={dashboard.table}>
              <thead>
                <tr>
                  <th>Username</th>
                  <th>Name</th>
                  <th>Course</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {accountPager.pageItems.map((account) => (
                  <tr
                    key={account.id}
                    className={account.email ? undefined : styles.rowNoEmail}
                  >
                    <td data-label="Username">{account.username}</td>
                    <td data-label="Name">{account.display_name}</td>
                    <td data-label="Course">
                      {account.role === "consultant" ? (
                        <span className={styles.advisingCell}>
                          {advisingLabel(account.consultation_courses)}
                        </span>
                      ) : account.course ? (
                        <span className={dashboard.courseTag}>{account.course}</span>
                      ) : (
                        <span className={styles.dash}>—</span>
                      )}
                    </td>
                    <td data-label="Email">
                      {account.email ? (
                        account.email
                      ) : (
                        <span className={styles.emailMissing}>No email</span>
                      )}
                    </td>
                    <td data-label="Role">
                      <span className={`${styles.roleTag} ${styles[ROLE_TAG_CLASS[account.role]] || ""}`}>
                        {account.role}
                      </span>
                    </td>
                    <td data-label="Status">
                      <span
                        className={`${styles.roleTag} ${account.is_active ? styles.activeTag : styles.inactiveTag}`}
                      >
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
                            onClick={() => {
                              setError("");
                              setMessage("");
                              setConfirmError("");
                              setDeactivateTarget(account);
                            }}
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
            {visibleAccounts.length === 0 && (
              <div className={dashboard.emptyState}>
                <Icon name="user" size={22} />
                <p>
                  {query
                    ? `No account matches "${accountQuery.trim()}".`
                    : "No accounts match this filter."}
                </p>
              </div>
            )}
          </div>
          <Pagination
            label="Accounts pagination"
            page={accountPager.page}
            pageCount={accountPager.pageCount}
            pageSize={accountPager.pageSize}
            totalItems={accountPager.totalItems}
            onPageChange={accountPager.setPage}
          />
        </section>

        <section className={`${ui.card} ${dashboard.sectionCard}`}>
          <div className={styles.sectionHeadRow}>
            <h2>
              Password requests{" "}
              <span className={dashboard.countPill}>{passwordRequests.length}</span>
            </h2>
          </div>
          <p className={styles.hoursSummary}>
            <Icon name="lock" size={17} />
            <span>
              People who forgot their password ask from the sign-in page. Each request shows the
              account that uses the email they typed. Set a new password, then tell the person.
            </span>
          </p>
          <div className={dashboard.tableWrap}>
            <table className={dashboard.table}>
              <thead>
                <tr>
                  <th>Person</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Asked</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {passwordPager.pageItems.map((item) => (
                  <tr key={item.id}>
                    <td data-label="Person">
                      {item.display_name || item.username}
                      <span className={styles.waiting}>{item.username}</span>
                    </td>
                    <td data-label="Email">
                      {item.account_email || item.email || (
                        <span className={styles.emailMissing}>No email</span>
                      )}
                      {item.email &&
                        item.account_email &&
                        item.email.toLowerCase() !== item.account_email.toLowerCase() && (
                          <span className={styles.waiting}>asked with {item.email}</span>
                        )}
                    </td>
                    <td data-label="Role">
                      <span
                        className={`${styles.roleTag} ${styles[ROLE_TAG_CLASS[item.role]] || ""}`}
                      >
                        {ROLE_LABELS[item.role] || item.role}
                      </span>
                    </td>
                    <td data-label="Asked">{formatDateTime(item.created_at)}</td>
                    <td data-label="Actions">
                      <div className={dashboard.tableActions}>
                        <button
                          type="button"
                          className={`${ui.btn} ${ui.btnPrimary} ${dashboard.smallBtn}`}
                          disabled={busy}
                          onClick={() => {
                            setConfirmError("");
                            setNewPassword("");
                            setResetTarget(item);
                          }}
                        >
                          Set password
                        </button>
                        <button
                          type="button"
                          className={`${ui.btn} ${ui.btnSecondary} ${dashboard.smallBtn}`}
                          disabled={busy}
                          onClick={() => {
                            setConfirmError("");
                            setDismissTarget(item);
                          }}
                        >
                          Dismiss
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {passwordRequests.length === 0 && (
              <div className={dashboard.emptyState}>
                <Icon name="lock" size={22} />
                <p>No one asked for a new password.</p>
              </div>
            )}
          </div>
          <Pagination
            label="Password requests pagination"
            page={passwordPager.page}
            pageCount={passwordPager.pageCount}
            pageSize={passwordPager.pageSize}
            totalItems={passwordPager.totalItems}
            onPageChange={passwordPager.setPage}
          />
        </section>

        <section className={`${ui.card} ${dashboard.sectionCard}`}>
          <div className={styles.sectionHeadRow}>
            <h2>Office Hours</h2>
          </div>
          <p className={styles.hoursSummary}>
            <Icon name="calendar" size={17} />
            <span>
              Students can book from {formatClock(hours.open_time)} to{" "}
              {formatClock(hours.close_time)}, every 30 minutes.{" "}
              {hours.hasBreak
                ? `Lunch break: ${formatClock(hours.break_start)} to ${formatClock(hours.break_end)}.`
                : "No lunch break."}
            </span>
          </p>
          <form className={styles.hoursForm} onSubmit={handleSaveHours}>
            <div className={styles.hoursRow}>
              <div className={ui.field}>
                <label className={ui.label} htmlFor="hours-open">Opens at</label>
                <select
                  id="hours-open"
                  className={ui.select}
                  value={hours.open_time}
                  onChange={(e) => {
                    hoursDirty.current = true;
                    setHours({ ...hours, open_time: e.target.value });
                  }}
                >
                  {CLOCK_CHOICES.map((clock) => (
                    <option key={clock} value={clock}>{formatClock(clock)}</option>
                  ))}
                </select>
              </div>
              <div className={ui.field}>
                <label className={ui.label} htmlFor="hours-close">Closes at</label>
                <select
                  id="hours-close"
                  className={ui.select}
                  value={hours.close_time}
                  onChange={(e) => {
                    hoursDirty.current = true;
                    setHours({ ...hours, close_time: e.target.value });
                  }}
                >
                  {CLOCK_CHOICES.map((clock) => (
                    <option key={clock} value={clock}>{formatClock(clock)}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className={styles.breakBox}>
              <label className={styles.breakToggle}>
                <input
                  type="checkbox"
                  checked={hours.hasBreak}
                  onChange={(e) => {
                    hoursDirty.current = true;
                    setHours({ ...hours, hasBreak: e.target.checked });
                  }}
                />
                Add a lunch break
              </label>
              {hours.hasBreak && (
                <div className={styles.hoursRow}>
                  <div className={ui.field}>
                    <label className={ui.label} htmlFor="hours-break-start">Break from</label>
                    <select
                      id="hours-break-start"
                      className={ui.select}
                      value={hours.break_start}
                                              onChange={(e) => {
                          hoursDirty.current = true;
                          setHours({ ...hours, break_start: e.target.value });
                        }}
                    >
                      {CLOCK_CHOICES.map((clock) => (
                        <option key={clock} value={clock}>{formatClock(clock)}</option>
                      ))}
                    </select>
                  </div>
                  <div className={ui.field}>
                    <label className={ui.label} htmlFor="hours-break-end">Break until</label>
                    <select
                      id="hours-break-end"
                      className={ui.select}
                      value={hours.break_end}
                                              onChange={(e) => {
                          hoursDirty.current = true;
                          setHours({ ...hours, break_end: e.target.value });
                        }}
                    >
                      {CLOCK_CHOICES.map((clock) => (
                        <option key={clock} value={clock}>{formatClock(clock)}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </div>
            <div className={styles.hoursActions}>
              <button
                type="submit"
                className={`${ui.btn} ${ui.btnPrimary} ${dashboard.smallBtn}`}
                disabled={busy}
              >
                Save Hours
              </button>
            </div>
          </form>
        </section>

        <section className={`${ui.card} ${dashboard.sectionCard}`}>
          <div className={styles.sectionHeadRow}>
            <h2>
              Admin activity <span className={dashboard.countPill}>{activity.length}</span>
            </h2>
          </div>
          {activity.length === 0 ? (
            <StateMessage
              icon="staff-badge"
              title="No admin changes yet."
              hint="Account and office hour changes appear here."
            />
          ) : (
            <ul className={styles.activityList}>
              {activityPager.pageItems.map((entry) => (
                <li key={entry.id} className={styles.activityItem}>
                  <div className={styles.activityHead}>
                    <span className={styles.activityAction}>
                      {ACTION_LABELS[entry.action] || entry.action}
                    </span>
                    {entry.target && (
                      <span className={styles.activityTarget}>{entry.target}</span>
                    )}
                  </div>
                  {entry.detail && (
                    <span className={styles.activityDetail}>{entry.detail}</span>
                  )}
                  <span className={styles.activityMeta}>
                    {entry.actor_name} · {formatDateTime(entry.created_at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <Pagination
            label="Admin activity pagination"
            page={activityPager.page}
            pageCount={activityPager.pageCount}
            pageSize={activityPager.pageSize}
            totalItems={activityPager.totalItems}
            onPageChange={activityPager.setPage}
          />
          <p className={`${ui.muted} ${styles.pagerNote}`}>
            Every account change and every office hour change is kept here.
          </p>
        </section>

        <section className={`${ui.card} ${dashboard.sectionCard}`}>
          <div className={styles.sectionHeadRow}>
            <h2>
              Appointments Overview{" "}
              <span className={dashboard.countPill}>{visibleAppointments.length}</span>
              {visitSearch && visibleAppointments.length !== appointments.length && (
                <span className={dashboard.statNote}> of {appointments.length}</span>
              )}
            </h2>
            <div className={styles.filterRow}>
              <input
                type="search"
                className={`${ui.input} ${styles.searchInput}`}
                value={visitQuery}
                onChange={(e) => setVisitQuery(e.target.value)}
                placeholder="Search student, consultant or topic"
                aria-label="Search visits by student name, consultant name or topic"
              />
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
          </div>
          {lateRequests.length > 0 && (
            <div className={ui.alertError} role="status">
              {lateRequests.length === 1
                ? "1 request has waited more than 24 hours."
                : `${lateRequests.length} requests have waited more than 24 hours.`}{" "}
              Answer these first.
            </div>
          )}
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
                {visitPager.pageItems.map((appointment) => (
                  <tr key={appointment.id}>
                    <td data-label="Student">{appointment.student_name}</td>
                    <td data-label="Consultant">{appointment.consultant_name}</td>
                    <td data-label="Visit At">{formatDateTime(appointment.visit_at)}</td>
                    <td data-label="Status">
                      <span className={statusBadgeClass(appointment.status)}>
                        {STATUS_LABELS[appointment.status] || appointment.status}
                      </span>
                      {appointment.status === "pending" && (
                        <span
                          className={`${styles.waiting} ${
                            waitingHours(appointment.created_at) > 24 ? styles.waitingLate : ""
                          }`}
                        >
                          {waitingLabel(appointment.created_at)}
                        </span>
                      )}
                    </td>
                    <td data-label="Topic">{appointment.topic || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {visibleAppointments.length === 0 && (
              <div className={dashboard.emptyState}>
                <Icon name="calendar" size={22} />
                <p>
                  {visitSearch
                    ? `No visit matches "${visitQuery.trim()}".`
                    : "No appointments match this filter."}
                </p>
              </div>
            )}
          </div>
          <Pagination
            label="Appointments overview pagination"
            page={visitPager.page}
            pageCount={visitPager.pageCount}
            pageSize={visitPager.pageSize}
            totalItems={visitPager.totalItems}
            onPageChange={visitPager.setPage}
          />
          <p className={`${ui.muted} ${styles.pagerNote}`}>
            Admin view is read-only. Only the assigned student and consultant can act on or chat
            in an appointment.
          </p>
        </section>
      </div>

        </>
      )}

      {editing && (
        <EditAccountDialog
          editing={editing}
          isSelf={editing.id === user?.id}
          busy={busy}
          onChange={setEditing}
          onSubmit={handleUpdate}
          onClose={() => setEditing(null)}
        />
      )}

      {resetTarget && (
        <ConfirmDialog
          eyebrow="New password"
          title="Set a new password?"
          lead={`${resetTarget.display_name || resetTarget.username} · ${resetTarget.username}`}
          hint="Tell the person this password. Their other sessions end, so they must sign in again."
          confirmLabel="Save password"
          busyLabel="Saving…"
          closeLabel="Cancel"
          tone="primary"
          busy={busy}
          error={confirmError}
          onClose={() => {
            setResetTarget(null);
            setNewPassword("");
            setConfirmError("");
          }}
          onConfirm={applyNewPassword}
        >
          <div className={ui.field}>
            <label className={ui.label} htmlFor="request-new-password">
              New password
            </label>
            <input
              id="request-new-password"
              type="password"
              className={ui.input}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
              minLength={8}
              required
              autoFocus
            />
          </div>
        </ConfirmDialog>
      )}

      {dismissTarget && (
        <ConfirmDialog
          eyebrow="Dismiss request"
          title="Dismiss this request?"
          lead={`${dismissTarget.display_name || dismissTarget.username} · ${dismissTarget.username}`}
          hint="The password stays the same. The person can ask again."
          confirmLabel="Dismiss"
          busyLabel="Working…"
          closeLabel="Keep it"
          busy={busy}
          error={confirmError}
          onClose={() => {
            setDismissTarget(null);
            setConfirmError("");
          }}
          onConfirm={dismissRequest}
        />
      )}

      {deactivateTarget && (
        <ConfirmDialog
          eyebrow="Deactivate account"
          title="Deactivate this account?"
          lead={`${deactivateTarget.display_name || deactivateTarget.username} · ${deactivateTarget.username} (${deactivateTarget.role})`}
          hint="The person cannot sign in. You can turn the account back on with Reactivate."
          confirmLabel="Deactivate"
          busyLabel="Working…"
          closeLabel="Keep active"
          busy={busy}
          error={confirmError}
          onClose={() => setDeactivateTarget(null)}
          onConfirm={() => deactivateAccount(deactivateTarget)}
        />
      )}

      {saveTarget && (
        <ConfirmDialog
          eyebrow="Confirm account change"
          title="Save this change?"
          lead={`${saveTarget.username} · ${saveTarget.lead}`}
          hint="This changes what the person can do. Check it before you save."
          confirmLabel="Save changes"
          busyLabel="Saving…"
          closeLabel="Go back"
          busy={busy}
          error={confirmError}
          onClose={() => setSaveTarget(null)}
          onConfirm={() => saveAccount(saveTarget.payload, true)}
        />
      )}
    </div>
  );
}
