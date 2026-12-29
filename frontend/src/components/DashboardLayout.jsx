import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { NotificationsProvider } from "../context/NotificationsContext";
import ui from "../styles/ui.module.css";
import styles from "./DashboardLayout.module.css";
import MobileMenu from "./MobileMenu";
import NotificationBell from "./NotificationBell";
import UserMenu from "./UserMenu";

export default function DashboardLayout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await logout();
    navigate("/login");
  };

  const portalLinks = [
    { label: "Dashboard", to: "/dashboard" },
    ...(user?.role === "student" ? [{ label: "Book Appointment", to: "/book" }] : []),
    { label: "Public Site", to: "/" },
  ];

  return (
    <NotificationsProvider>
      <div className={styles.site}>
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
              <Link key={link.to} to={link.to} className={styles.navLink}>
                {link.label}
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

      <main className={`${ui.container} ${styles.main}`}>{children}</main>

      <footer className={styles.footer}>
        <div className={ui.container}>
          <p>© {new Date().getFullYear()} DLL carespace</p>
        </div>
      </footer>
      </div>
    </NotificationsProvider>
  );
}
