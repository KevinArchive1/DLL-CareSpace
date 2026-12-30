import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { NotificationsProvider, useNotifications } from "../context/NotificationsContext";
import ui from "../styles/ui.module.css";
import styles from "./DashboardLayout.module.css";
import MobileMenu from "./MobileMenu";
import NotificationBell from "./NotificationBell";
import UserMenu from "./UserMenu";

function PortalHeader({ user, logout }) {
  const navigate = useNavigate();
  const { unreadTotal } = useNotifications();
  const badgeText = unreadTotal > 9 ? "9+" : String(unreadTotal);

  const handleSignOut = async () => {
    await logout();
    navigate("/login");
  };

  const portalLinks = [
    { label: "Dashboard", to: "/dashboard", badge: unreadTotal },
    ...(user?.role === "student" ? [{ label: "Book Appointment", to: "/book" }] : []),
    { label: "Public Site", to: "/" },
  ];

  return (
      <header className={styles.header}>
        <div className={`${ui.container} ${styles.headerInner}`}>
          <Link className={styles.brand} to="/dashboard">
            <img
              className={styles.brandMark}
              src="/assets/images/brand-logo.png"
              alt=""
              width="44"
              height="44"
            />
            <span>
              <span className={styles.brandName}>DLL carespace</span>
              <span className={styles.brandTagline}>Consultation Portal</span>
            </span>
          </Link>

          <nav className={styles.nav} aria-label="Portal navigation">
            {portalLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className={styles.navLink}
                aria-label={link.badge > 0 ? `${link.label}, ${link.badge} unread messages` : undefined}
              >
                {link.label}
                {link.badge > 0 && (
                  <span className={styles.navBadge} aria-hidden="true">
                    {badgeText}
                  </span>
                )}
              </Link>
            ))}
          </nav>

          <div className={styles.controls}>
            <NotificationBell />
            <UserMenu user={user} onSignOut={handleSignOut} />

          <MobileMenu
            label="Portal Menu"
            links={portalLinks}
            footer={
              <div className={styles.drawerUser}>
                <span className={styles.roleChip}>{user?.role}</span>
                <span className={styles.drawerName}>{user?.display_name || user?.username}</span>
                <button
                  type="button"
                  className={`${ui.btn} ${ui.btnSecondary}`}
                  onClick={() => {
                    handleSignOut();
                  }}
                >
                  Sign Out
                </button>
              </div>
            }
          />
          </div>
        </div>
      </header>
  );
}

export default function DashboardLayout({ children }) {
  const { user, logout } = useAuth();

  return (
    <NotificationsProvider>
      <div className={styles.site}>
        <PortalHeader user={user} logout={logout} />

        <main className={`${ui.container} ${styles.main}`}>{children}</main>

        <footer className={styles.footer}>
          <div className={ui.container}>
            <p>© {new Date().getFullYear()} KevinArchive1</p>
          </div>
        </footer>
      </div>
    </NotificationsProvider>
  );
}
