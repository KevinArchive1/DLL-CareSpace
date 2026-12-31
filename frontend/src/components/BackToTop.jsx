import { useEffect, useState } from "react";
import useScrollFrame from "../hooks/useScrollFrame";
import { prefersReducedMotion } from "../utils/motion";
import Icon from "./Icon";
import styles from "./BackToTop.module.css";

const SHOW_AFTER = 480;

/* Round button that appears after the user scrolls down and returns to the top. */
export default function BackToTop({ replacedByPenguin = false }) {
  const [visible, setVisible] = useState(false);
  const [penguinTakesSpot, setPenguinTakesSpot] = useState(false);

  /* On a touch screen the penguin takes this spot, so hide this button. */
  useEffect(() => {
    const coarse = window.matchMedia("(hover: none), (pointer: coarse)");
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () =>
      setPenguinTakesSpot(
        replacedByPenguin && coarse.matches && !fine.matches && !calm.matches,
      );
    sync();
    coarse.addEventListener("change", sync);
    fine.addEventListener("change", sync);
    calm.addEventListener("change", sync);
    return () => {
      coarse.removeEventListener("change", sync);
      fine.removeEventListener("change", sync);
      calm.removeEventListener("change", sync);
    };
  }, [replacedByPenguin]);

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

  if (penguinTakesSpot) return null;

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
