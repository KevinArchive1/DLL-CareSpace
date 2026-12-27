import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import styles from "./Layout.module.css";
import ui from "../styles/ui.module.css";
import MobileMenu from "./MobileMenu";
import Icon from "./Icon";
import PenguinToggle from "./PenguinToggle";

const NAV_LINKS = [
  { label: "Home", href: "#home", icon: "lotus" },
  { label: "Explore AI Tools", href: "#ai-tools", icon: "search" },
  { label: "Emotional Intelligence", href: "#emotional-intelligence", icon: "lightbulb" },
  { label: "Counseling", href: "#counseling", icon: "calendar" },
  { label: "About", href: "#about", icon: "heart" },
];

const SUPPORT_LINKS = [
  { label: "Privacy Reminder", href: "#privacy-reminder", icon: "shield" },
  { label: "Consultant Support", href: "#consultant-support", icon: "chat" },
  { label: "Emergency Support", href: "#emergency-support", icon: "phone" },
];

export default function Layout({ children, penguinOn, onTogglePenguin }) {
  const { user } = useAuth();

  return (
    <div className={styles.site}>
      <header className={styles.header}>
        <div className={`${ui.container} ${styles.headerInner}`}>
          <Link className={styles.brand} to="/">
            <img
              className={styles.brandMark}
              src="/assets/images/brand-logo.png"
              alt=""
              width="42"
              height="42"
            />
            <span className={styles.brandName}>DLL carespace</span>
          </Link>

          <nav className={styles.nav} aria-label="Main navigation">
            {NAV_LINKS.map((link) => (
              <a key={link.href} className={styles.navLink} href={link.href}>
                {link.label}
              </a>
            ))}
          </nav>

          <div className={styles.headerActions}>
            {onTogglePenguin && (
              <PenguinToggle on={penguinOn} onToggle={onTogglePenguin} />
            )}

            <Link
              className={`${ui.btn} ${ui.btnPrimary} ${styles.navAction}`}
              to={user ? "/dashboard" : "/login"}
            >
              {user ? "Go to Dashboard" : "Sign In"}
            </Link>

            <MobileMenu
              label="Explore DLL carespace"
              links={NAV_LINKS}
              supportLinks={SUPPORT_LINKS}
              footer={
                <>
                  <Link
                    className={`${ui.btn} ${ui.btnPrimary}`}
                    to={user ? "/dashboard" : "/login"}
                  >
                    {user ? "Go to Dashboard" : "Sign In"}
                  </Link>
                  <p>You deserve support, online and offline.</p>
                </>
              }
            />
          </div>
        </div>
      </header>

      <main className={styles.main}>{children}</main>

      <footer className={styles.footer}>
        <div className={`${ui.container} ${styles.footerInner}`}>
          <div className={styles.footerBrand}>
            <img
              className={styles.footerMark}
              src="/assets/images/brand-logo.png"
              alt=""
              width="34"
              height="34"
            />
            <p>You deserve support, online and offline.</p>
          </div>
          <nav className={styles.footerLinks} aria-label="Support information">
            {SUPPORT_LINKS.map((link) => (
              <a key={link.href} className={styles.footerLink} href={link.href}>
                <Icon name={link.icon} size={15} />
                {link.label}
              </a>
            ))}
          </nav>
          <p className={styles.footerNote}>
            © {new Date().getFullYear()} DLL carespace. AI can support reflection, not replace human care.
          </p>
        </div>
      </footer>
    </div>
  );
}
