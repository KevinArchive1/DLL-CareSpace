import { useEffect } from "react";

/**
 * Calls load() now, then again on a timer and when the tab or window becomes
 * active. Only one call runs at a time.
 * The first call gets silent=false. Timer and focus calls get silent=true, so
 * pages can skip error banners and form prompts during a quiet refresh.
 */
export default function useLiveData(load, intervalMs = 8000) {
  useEffect(() => {
    let active = true;
    let busy = false;

    const run = async (silent) => {
      if (!active || busy) return;
      busy = true;
      try {
        await load(silent);
      } finally {
        busy = false;
      }
    };
    const onActive = () => {
      if (document.visibilityState === "visible") run(true);
    };

    run(false);
    const timer = window.setInterval(() => run(true), intervalMs);
    window.addEventListener("focus", onActive);
    document.addEventListener("visibilitychange", onActive);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", onActive);
      document.removeEventListener("visibilitychange", onActive);
    };
  }, [load, intervalMs]);
}
