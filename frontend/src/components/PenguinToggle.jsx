import { useEffect, useState } from "react";
import styles from "./PenguinToggle.module.css";

/**
 * Small switch in the header that turns the penguin on or off.
 * It shows only when a mouse or a finger can have the penguin.
 */
export default function PenguinToggle({ on, onToggle }) {
  const [supported, setSupported] = useState(false);

  useEffect(() => {
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const coarse = window.matchMedia("(hover: none), (pointer: coarse)");
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    /* A mouse gives the cursor penguin, a finger gives the tap penguin. */
    const sync = () =>
      setSupported((fine.matches || coarse.matches) && !calm.matches);
    sync();
    fine.addEventListener("change", sync);
    coarse.addEventListener("change", sync);
    calm.addEventListener("change", sync);
    return () => {
      fine.removeEventListener("change", sync);
      coarse.removeEventListener("change", sync);
      calm.removeEventListener("change", sync);
    };
  }, []);

  if (!supported) return null;

  return (
    <button
      type="button"
      className={`${styles.toggle} ${on ? styles.on : ""}`}
      onClick={onToggle}
      aria-pressed={on}
      aria-label={`Penguin cursor is ${on ? "on" : "off"}. Turn it ${on ? "off" : "on"}.`}
      title={`Penguin cursor: ${on ? "on" : "off"}`}
    >
      <svg className={styles.penguin} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <ellipse cx="12" cy="13" rx="8" ry="9.2" />
        <ellipse className={styles.belly} cx="12" cy="14.6" rx="5.2" ry="6.2" />
        <circle className={styles.eye} cx="9.6" cy="10.4" r="1.3" />
        <circle className={styles.eye} cx="14.4" cy="10.4" r="1.3" />
        <path className={styles.beak} d="M10 14.2 12 14.8 14 14.2 12 16 Z" />
      </svg>
      <span className={styles.label}>Penguin</span>
      <span className={styles.track} aria-hidden="true">
        <span className={styles.knob} />
      </span>
    </button>
  );
}
