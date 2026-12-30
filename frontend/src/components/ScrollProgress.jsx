import { useRef } from "react";
import useScrollFrame from "../hooks/useScrollFrame";
import styles from "./ScrollProgress.module.css";

/* Thin bar at the top of the page that fills as the user scrolls. */
export default function ScrollProgress() {
  const fillRef = useRef(null);

  useScrollFrame(() => {
    const fill = fillRef.current;
    if (!fill) return;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const progress = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    fill.style.transform = `scaleX(${progress})`;
  });

  return (
    <div className={styles.track} aria-hidden="true">
      <span ref={fillRef} className={styles.fill} />
    </div>
  );
}
