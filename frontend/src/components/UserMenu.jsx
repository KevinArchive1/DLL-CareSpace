import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import useFocusTrap from "../hooks/useFocusTrap";
import Icon from "./Icon";
import ThemeSwitcher from "./ThemeSwitcher";
import ui from "../styles/ui.module.css";
import styles from "./UserMenu.module.css";

export default function UserMenu({ user, onSignOut }) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const drawerRef = useRef(null);
  const close = () => setOpen(false);
  useFocusTrap(drawerRef, open);

  useEffect(() => {
    if (!open) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  const name = user?.display_name || user?.username;

  return (
    <div className={styles.wrap}>
      <button
        type="button"
        className={`${styles.trigger} ${open ? styles.triggerOpen : ""}`}
        aria-label="Account menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((prev) => !prev)}
      >
        <img
          className={styles.avatar}
          src="/assets/images/user-avatar.svg"
          alt=""
          width="44"
          height="44"
        />
      </button>

      {open &&
        createPortal(
          <>
            <div className={styles.backdrop} onClick={close} aria-hidden="true" />
            <aside
              id={menuId}
              ref={drawerRef}
              className={styles.drawer}
              role="dialog"
              aria-modal="true"
              aria-label="Account menu"
              tabIndex={-1}
            >
              <div className={styles.drawerHead}>
                <div className={styles.identity}>
                  <img
                    className={styles.drawerAvatar}
                    src="/assets/images/user-avatar.svg"
                    alt=""
                    width="52"
                    height="52"
                  />
                  <div className={styles.identityText}>
                    <span className={styles.name}>{name}</span>
                    <span className={styles.roleChip}>{user?.role}</span>
                  </div>
                </div>
                <button
                  type="button"
                  className={styles.closeButton}
                  onClick={close}
                  aria-label="Close account menu"
                >
                  <Icon name="close" size={17} />
                </button>
              </div>

              <dl className={styles.details}>
                <div className={styles.detailRow}>
                  <dt>Username</dt>
                  <dd>{user?.username}</dd>
                </div>
                {user?.email && (
                  <div className={styles.detailRow}>
                    <dt>Email</dt>
                    <dd>{user.email}</dd>
                  </div>
                )}
                {user?.role === "student" && (
                  <div className={styles.detailRow}>
                    <dt>Course</dt>
                    <dd>{user.course || "Not set"}</dd>
                  </div>
                )}
                {user?.role === "consultant" && (
                  <div className={styles.detailRow}>
                    <dt>Advises on</dt>
                    <dd>
                      {user.consultation_courses?.length
                        ? user.consultation_courses.join(", ")
                        : "Not set"}
                    </dd>
                  </div>
                )}
              </dl>

              <div className={styles.themeSlot}>
                <ThemeSwitcher />
              </div>

              <div className={styles.drawerFooter}>
                {(user?.role === "student" || user?.role === "consultant") && (
                  <Link
                    to="/account"
                    className={`${ui.btn} ${ui.btnSecondary} ${styles.signOut}`}
                    onClick={close}
                  >
                    Account Settings
                  </Link>
                )}
                {(user?.role === "student" || user?.role === "consultant") && (
                  <Link
                    to="/account/password"
                    className={`${ui.btn} ${ui.btnSecondary} ${styles.signOut}`}
                    onClick={close}
                  >
                    Change Password
                  </Link>
                )}
                <button
                  type="button"
                  className={`${ui.btn} ${ui.btnSecondary} ${styles.signOut}`}
                  onClick={() => {
                    close();
                    onSignOut();
                  }}
                >
                  Sign Out
                </button>
              </div>
            </aside>
          </>,
          document.body,
        )}
    </div>
  );
}
