import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import useScrollFrame from "../hooks/useScrollFrame";
import styles from "./Layout.module.css";
import ui from "../styles/ui.module.css";
import MobileMenu from "./MobileMenu";
import Icon from "./Icon";
import PenguinToggle from "./PenguinToggle";
import ScrollProgress from "./ScrollProgress";
import BackToTop from "./BackToTop";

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
  const [activeSection, setActiveSection] = useState("home");
  const [scrolled, setScrolled] = useState(false);

  useScrollFrame(() => {
    // Shrink the header and add a shadow after the first scroll.
    const nextScrolled = window.scrollY > 16;
    setScrolled((prev) => (prev === nextScrolled ? prev : nextScrolled));

    // Mark the nav link of the section that is in view.
    const sections = NAV_LINKS.map((link) =>
      document.getElementById(link.href.slice(1))
    ).filter(Boolean);
    if (!sections.length) return;

    const line = window.innerHeight * 0.35;
    let current = sections[0].id;
    sections.forEach((section) => {
      if (section.getBoundingClientRect().top <= line) current = section.id;
    });
    // Near the page end, keep the last section marked.
    const atBottom =
      window.innerHeight + window.scrollY >=
      document.documentElement.scrollHeight - 2;
    if (atBottom) current = sections[sections.length - 1].id;
    setActiveSection((prev) => (prev === current ? prev : current));
  });

  return (
    <div className={styles.site}>
      <ScrollProgress />
      <header className={`${styles.header} ${scrolled ? styles.headerCompact : ""}`}>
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
            {NAV_LINKS.map((link) => {
              const isActive = activeSection === link.href.slice(1);
              return (
                <a
                  key={link.href}
                  className={`${styles.navLink} ${isActive ? styles.navLinkActive : ""}`}
                  href={link.href}
                  aria-current={isActive ? "location" : undefined}
                >
                  {link.label}
                </a>
              );
            })}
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
      <div className={styles.headerSpacer} aria-hidden="true" />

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
            © {new Date().getFullYear()} KevinArchive1. AI can support reflection, not replace human care.
          </p>
        </div>
      </footer>
      <BackToTop replacedByPenguin={penguinOn} />
    </div>
  );
}
