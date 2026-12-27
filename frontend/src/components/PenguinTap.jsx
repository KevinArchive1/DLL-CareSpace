import { useEffect, useRef, useState } from "react";
import styles from "./PenguinTap.module.css";

/* How long one penguin stays on screen. Matches the CSS animation. */
const LIFE = 1300;

let nextId = 0;

/**
 * A small penguin that pops up where a finger taps.
 * It waves or blinks, then fades out. Taps on the page still work,
 * because the layer takes no pointer events and nothing is cancelled.
 * It is off with the penguin switch and with reduced motion.
 */
export default function PenguinTap({ enabled = true }) {
  const [supported, setSupported] = useState(false);
  const [taps, setTaps] = useState([]);
  const timers = useRef(new Map());

  useEffect(() => {
    const coarse = window.matchMedia("(hover: none), (pointer: coarse)");
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setSupported(coarse.matches && !calm.matches);
    sync();
    coarse.addEventListener("change", sync);
    calm.addEventListener("change", sync);
    return () => {
      coarse.removeEventListener("change", sync);
      calm.removeEventListener("change", sync);
    };
  }, []);

  const active = enabled && supported;

  useEffect(() => {
    if (!active) return undefined;

    const onTap = (event) => {
      /* A mouse or a pen is not a finger tap. */
      if (event.pointerType === "mouse") return;

      const x = Math.min(Math.max(event.clientX, 26), window.innerWidth - 26);
      const y = Math.min(Math.max(event.clientY, 66), window.innerHeight - 8);
      nextId += 1;
      const id = nextId;

      setTaps((list) => [
        ...list.slice(-2),
        { id, x, y, odd: id % 2 === 1 },
      ]);

      const timer = window.setTimeout(() => {
        setTaps((list) => list.filter((tap) => tap.id !== id));
        timers.current.delete(id);
      }, LIFE);
      timers.current.set(id, timer);
    };

    const pending = timers.current;
    window.addEventListener("pointerdown", onTap, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", onTap);
      pending.forEach((timer) => window.clearTimeout(timer));
      pending.clear();
      setTaps([]);
    };
  }, [active]);

  if (!active) return null;

  return (
    <div className={styles.layer} aria-hidden="true">
      {taps.map((tap) => (
        <div
          key={tap.id}
          className={`${styles.burst} ${tap.odd ? styles.waving : styles.blinking}`}
          style={{ "--tap-x": `${tap.x}px`, "--tap-y": `${tap.y}px` }}
        >
          <svg className={styles.penguin} viewBox="0 0 30 36" focusable="false">
            <ellipse
              className={styles.shadow}
              cx="15"
              cy="33.4"
              rx="9.6"
              ry="2.4"
              fill="rgba(27, 33, 54, 0.22)"
            />
            <ellipse cx="11.4" cy="32" rx="3.2" ry="1.7" fill="#dd9a57" />
            <ellipse cx="18.6" cy="32" rx="3.2" ry="1.7" fill="#dd9a57" />

            <ellipse
              className={styles.flipperLeft}
              cx="3.2"
              cy="19"
              rx="2.4"
              ry="5.4"
              transform="rotate(16 3.2 19)"
              fill="#1b2136"
            />
            <ellipse
              className={styles.flipperRight}
              cx="26.8"
              cy="19"
              rx="2.4"
              ry="5.4"
              transform="rotate(-16 26.8 19)"
              fill="#1b2136"
            />

            <ellipse cx="15" cy="18" rx="10.2" ry="12" fill="#1b2136" />
            <ellipse cx="10.4" cy="8.6" rx="4" ry="2.4" fill="#3c4462" opacity="0.95" />
            <ellipse cx="15" cy="21.8" rx="6.6" ry="7.2" fill="#f7fafc" />
            <ellipse cx="15" cy="25.2" rx="5" ry="2.6" fill="rgba(120, 133, 160, 0.2)" />

            <g className={styles.eyes}>
              <circle cx="11.8" cy="12" r="2.3" fill="#f7fafc" />
              <circle cx="18.2" cy="12" r="2.3" fill="#f7fafc" />
              <circle cx="12.1" cy="12.3" r="1.15" fill="#1b2136" />
              <circle cx="17.9" cy="12.3" r="1.15" fill="#1b2136" />
            </g>

            <path d="M12.2 15 15 15.9 17.8 15 15 18.4 Z" fill="#eaa367" />
          </svg>
        </div>
      ))}
    </div>
  );
}
