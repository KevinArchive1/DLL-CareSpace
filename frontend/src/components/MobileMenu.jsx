import { useEffect, useId, useState } from "react";
import { Link } from "react-router-dom";
import styles from "./MobileMenu.module.css";

export default function MobileMenu({ links, footer, label = "Menu" }) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const close = () => setOpen(false);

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

  return (
    <div className={styles.wrap}>
      <button
        type="button"
        className={`${styles.toggle} ${open ? styles.toggleOpen : ""}`}
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className={styles.bar} />
        <span className={styles.bar} />
        <span className={styles.bar} />
      </button>

      {open && (
        <>
          <div className={styles.backdrop} onClick={close} aria-hidden="true" />
          <nav
            id={menuId}
            className={styles.drawer}
            aria-label={label}
          >
            <div className={styles.drawerHead}>
              <span className={styles.drawerTitle}>{label}</span>
              <button
                type="button"
                className={styles.closeButton}
                onClick={close}
                aria-label="Close menu"
              >
                ×
              </button>
            </div>

            <div className={styles.drawerLinks}>
              {links.map((link) =>
                link.to ? (
                  <Link
                    key={link.label}
                    to={link.to}
                    className={styles.drawerLink}
                    onClick={close}
                  >
                    {link.label}
                  </Link>
                ) : (
                  <a
                    key={link.label}
                    href={link.href}
                    className={styles.drawerLink}
                    onClick={close}
                  >
                    {link.label}
                  </a>
                )
              )}
            </div>

            {footer && <div className={styles.drawerFooter}>{footer}</div>}
          </nav>
        </>
      )}
    </div>
  );
}
