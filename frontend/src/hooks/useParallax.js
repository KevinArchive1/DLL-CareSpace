import { prefersReducedMotion } from "../utils/motion";
import useScrollFrame from "./useScrollFrame";

/* Set --parallax-y on the element, from a small shift opposite to scroll. */
export default function useParallax(ref, distance = 18) {
  useScrollFrame(() => {
    const element = ref.current;
    if (!element || prefersReducedMotion()) return;
    const rect = element.getBoundingClientRect();
    const offset =
      (rect.top + rect.height / 2 - window.innerHeight / 2) / window.innerHeight;
    const clamped = Math.max(-1, Math.min(1, offset));
    element.style.setProperty("--parallax-y", `${(-clamped * distance).toFixed(1)}px`);
  });
}
