import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import useFocusTrap from "../hooks/useFocusTrap";
import Icon from "./Icon";
import ThemeSwitcher from "./ThemeSwitcher";
import styles from "./MobileMenu.module.css";

export default function MobileMenu({ links, supportLinks, footer, label = "Menu" }) {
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

  const renderLink = (link) =>
    link.to ? (
      <Link
        key={link.label}
        to={link.to}
        className={styles.drawerLink}
        onClick={close}
        aria-label={
          link.badge > 0 ? `${link.label}, ${link.badge} unread messages` : undefined
        }
      >
        {link.icon && <Icon name={link.icon} size={19} className={styles.linkIcon} />}
        <span className={styles.linkLabel}>{link.label}</span>
        {link.badge > 0 && (
          <span className={styles.linkBadge} aria-hidden="true">
            {link.badge > 9 ? "9+" : link.badge}
          </span>
        )}
        <Icon name="arrow-right" size={15} className={styles.linkArrow} />
      </Link>
    ) : (
      <a
        key={link.label}
        href={link.href}
        className={styles.drawerLink}
        onClick={close}
        aria-label={
          link.badge > 0 ? `${link.label}, ${link.badge} unread messages` : undefined
        }
      >
        {link.icon && <Icon name={link.icon} size={19} className={styles.linkIcon} />}
        <span className={styles.linkLabel}>{link.label}</span>
        {link.badge > 0 && (
          <span className={styles.linkBadge} aria-hidden="true">
            {link.badge > 9 ? "9+" : link.badge}
          </span>
        )}
        <Icon name="arrow-right" size={15} className={styles.linkArrow} />
      </a>
    );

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

      {open &&
        createPortal(
          <>
          <div className={styles.backdrop} onClick={close} aria-hidden="true" />
          <div
            id={menuId}
            ref={drawerRef}
            className={styles.drawer}
            role="dialog"
            aria-modal="true"
            aria-label={label}
            tabIndex={-1}
          >
            <div className={styles.drawerHead}>
              <div className={styles.brand}>
                <img
                  className={styles.brandMark}
                  src="/assets/images/brand-logo.png"
                  alt=""
                  width="40"
                  height="40"
                />
                <div>
                  <span className={styles.brandName}>DLL carespace</span>
                  <span className={styles.brandNote}>{label}</span>
                </div>
              </div>
              <button
                type="button"
                className={styles.closeButton}
                onClick={close}
                aria-label="Close menu"
              >
                <Icon name="close" size={17} />
              </button>
            </div>

            <div className={styles.drawerLinks}>{links.map(renderLink)}</div>

            {supportLinks?.length > 0 && (
              <div className={styles.group}>
                <span className={styles.groupTitle}>Support</span>
                <div className={styles.drawerLinks}>
                  {supportLinks.map(renderLink)}
                </div>
              </div>
            )}

            <div className={styles.drawerBottom}>
              <div className={styles.themeSlot}>
                <ThemeSwitcher />
              </div>
              {footer && <div className={styles.drawerFooter}>{footer}</div>}
            </div>
          </div>
          </>,
          document.body,
        )}
    </div>
  );
}
