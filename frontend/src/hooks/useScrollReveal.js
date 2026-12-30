import { useEffect } from "react";
import { prefersReducedMotion } from "../utils/motion";

/* Show each [data-reveal] item inside rootRef when it scrolls into view. */
export default function useScrollReveal(rootRef) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const items = root.querySelectorAll("[data-reveal]");
    const showAll = () =>
      items.forEach((item) => item.setAttribute("data-reveal", "shown"));

    if (prefersReducedMotion() || !("IntersectionObserver" in window)) {
      showAll();
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.setAttribute("data-reveal", "shown");
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 }
    );
    items.forEach((item) => observer.observe(item));
    return () => observer.disconnect();
  }, [rootRef]);
}
