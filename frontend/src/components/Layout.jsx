import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import styles from "./Layout.module.css";
import ui from "../styles/ui.module.css";
import MobileMenu from "./MobileMenu";

const NAV_LINKS = [
  { label: "Home", href: "#home" },
  { label: "Explore AI Tools", href: "#ai-tools" },
  { label: "Emotional Intelligence", href: "#emotional-intelligence" },
  { label: "Counseling", href: "#counseling" },
  { label: "About", href: "#about" },
];

export default function Layout({ children }) {
  const { user } = useAuth();

  return (
    <div className={styles.site}>
      <header className={styles.header}>
        <div className={`${ui.container} ${styles.headerInner}`}>
          <Link className={styles.brand} to="/">
            <span className={styles.brandMark} aria-hidden="true">DC</span>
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
            <Link
              className={`${ui.btn} ${ui.btnPrimary} ${styles.navAction}`}
              to={user ? "/dashboard" : "/login"}
            >
              {user ? "Go to Dashboard" : "Sign In"}
            </Link>

            <MobileMenu
              label="Explore DLL carespace"
              links={NAV_LINKS}
              footer={
                <Link
                  className={`${ui.btn} ${ui.btnPrimary}`}
                  to={user ? "/dashboard" : "/login"}
                >
                  {user ? "Go to Dashboard" : "Sign In"}
                </Link>
              }
            />
          </div>
        </div>
      </header>

      <main className={styles.main}>{children}</main>

      <footer className={styles.footer} id="about">
        <div className={`${ui.container} ${styles.footerInner}`}>
          <p>© {new Date().getFullYear()} DLL carespace. AI can support reflection, not replace human care.</p>
          <p>Built for student wellbeing and consultant support.</p>
        </div>
      </footer>
    </div>
  );
}
