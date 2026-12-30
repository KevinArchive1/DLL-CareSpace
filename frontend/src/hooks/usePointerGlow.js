import { useEffect } from "react";
import { prefersReducedMotion } from "../utils/motion";

/* Set --glow-x and --glow-y on the nearest [data-glow] card under the mouse. */
export default function usePointerGlow(rootRef) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root || prefersReducedMotion()) return undefined;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      return undefined;
    }

    const onMove = (event) => {
      if (event.pointerType !== "mouse") return;
      const card = event.target.closest("[data-glow]");
      if (!card || !root.contains(card)) return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty("--glow-x", `${event.clientX - rect.left}px`);
      card.style.setProperty("--glow-y", `${event.clientY - rect.top}px`);
    };

    root.addEventListener("pointermove", onMove, { passive: true });
    return () => root.removeEventListener("pointermove", onMove);
  }, [rootRef]);
}
