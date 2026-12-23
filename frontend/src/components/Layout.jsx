import styles from "./Layout.module.css";
import ui from "../styles/ui.module.css";

const NAV_LINKS = [
  { label: "Home", href: "#home" },
  { label: "Explore AI Tools", href: "#ai-tools" },
  { label: "Emotional Intelligence", href: "#emotional-intelligence" },
  { label: "Counseling", href: "#counseling" },
  { label: "About", href: "#about" },
];

export default function Layout({ children, onSignIn, notice, onDismissNotice }) {
  return (
    <div className={styles.site}>
      <header className={styles.header}>
        <div className={`${ui.container} ${styles.headerInner}`}>
          <a className={styles.brand} href="#home">
            <span className={styles.brandMark} aria-hidden="true">DC</span>
            <span>
              <span className={styles.brandName}>DLL CareSpace</span>
              <span className={styles.brandTagline}>AI + You, A Healthier, Happier You</span>
            </span>
          </a>

          <nav className={styles.nav} aria-label="Main navigation">
            {NAV_LINKS.map((link) => (
              <a key={link.href} className={styles.navLink} href={link.href}>
                {link.label}
              </a>
            ))}
          </nav>

          <button
            type="button"
            className={`${ui.btn} ${ui.btnPrimary} ${styles.navAction}`}
            onClick={onSignIn}
          >
            Sign In
          </button>
        </div>
      </header>

      {notice && (
        <div role="status" className={styles.noticeBar}>
          <div className={`${ui.container} ${styles.noticeInner}`}>
            <span>{notice}</span>
            <button
              type="button"
              className={styles.noticeDismiss}
              onClick={onDismissNotice}
              aria-label="Dismiss notice"
            >
              ×
            </button>
          </div>
        </div>
      )}

      <main className={styles.main}>{children}</main>

      <footer className={styles.footer} id="about">
        <div className={`${ui.container} ${styles.footerInner}`}>
          <p>© {new Date().getFullYear()} DLL CareSpace. AI can support reflection, not replace human care.</p>
          <p>Built for student wellbeing and consultant support.</p>
        </div>
      </footer>
    </div>
  );
}
