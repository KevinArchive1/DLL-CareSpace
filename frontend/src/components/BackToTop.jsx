import { useState } from "react";
import useScrollFrame from "../hooks/useScrollFrame";
import { prefersReducedMotion } from "../utils/motion";
import Icon from "./Icon";
import styles from "./BackToTop.module.css";

const SHOW_AFTER = 480;

/* Round button that appears after the user scrolls down and returns to the top. */
export default function BackToTop() {
  const [visible, setVisible] = useState(false);

  useScrollFrame(() => {
    const next = window.scrollY > SHOW_AFTER;
    setVisible((prev) => (prev === next ? prev : next));
  });

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
  };

  return (
    <button
      type="button"
      className={`${styles.button} ${visible ? styles.buttonVisible : ""}`}
      onClick={scrollToTop}
      aria-label="Back to top"
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
    >
      <span className={styles.icon} aria-hidden="true">
        <Icon name="arrow-right" size={19} />
      </span>
    </button>
  );
}
