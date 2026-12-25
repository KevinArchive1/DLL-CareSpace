import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import ui from "../styles/ui.module.css";
import styles from "./DashboardLayout.module.css";
import MobileMenu from "./MobileMenu";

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
    <div className={styles.site}>
      <header className={styles.header}>
        <div className={`${ui.container} ${styles.headerInner}`}>
          <Link className={styles.brand} to="/dashboard">
            <span className={styles.brandMark} aria-hidden="true">DC</span>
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

          <div className={styles.userArea}>
            <span className={styles.roleChip}>{user?.role}</span>
            <span className={styles.userName}>{user?.display_name || user?.username}</span>
            <button
              type="button"
              className={`${ui.btn} ${ui.btnSecondary} ${styles.signOut}`}
              onClick={handleSignOut}
            >
              Sign Out
            </button>
          </div>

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
      </header>

      <main className={`${ui.container} ${styles.main}`}>{children}</main>

      <footer className={styles.footer}>
        <div className={ui.container}>
          <p>© {new Date().getFullYear()} DLL carespace</p>
        </div>
      </footer>
    </div>
  );
}
